"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";
import { requireAdmin } from "@/lib/admin/auth";
import { revalidateProduct } from "@/lib/cache/revalidate-public";
import { sendWhatsApp } from "@/lib/twilio";
import { buildPostDeliveryMessage } from "@/lib/reviews/post-delivery";
import type { Locale } from "@/lib/i18n-config";
import type { OrderStatus } from "@/lib/supabase/types";
import { COURIER_NAME, cairoDateISO, deliveryDeadline } from "@/lib/shipping/shared";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  MANUAL_DISCOUNT_NOTE_MAX,
  MANUAL_DISCOUNT_STATUSES,
  canSetManualDiscount,
  manualDiscountAmount,
  manualDiscountRoom,
  totalsWithManualDiscount,
  type ManualDiscountMode,
} from "@/lib/orders/manual-discount";
import {
  SHIPPING_FEE_MAX,
  SHIPPING_FEE_STATUSES,
  canSetShippingFee,
  parseShippingFee,
  totalsWithShippingFee,
} from "@/lib/orders/shipping-fee";

const ORDER_STATUSES: ReadonlyArray<OrderStatus> = [
  "pending",
  "confirmed",
  "processing",
  "shipped",
  "out_for_delivery",
  "delivered",
  "cancelled",
];

/**
 * Update an order's status from the admin orders list.
 *
 * When the new status is "delivered" we ALSO send the post-delivery
 * WhatsApp review prompt (same logic as /api/orders/[id]/mark-delivered,
 * inlined here so the action stays self-contained). Best-effort: if
 * Twilio isn't configured or the send fails, the status flip still
 * sticks and we log the failure.
 */
type ShippingAddressShape = {
  name?: string;
  phone?: string;
  locale?: Locale;
};

export async function updateOrderStatus(formData: FormData): Promise<void> {
  // Server Actions are addressable POST endpoints — the layout guard
  // doesn't protect them. Without this check any authenticated
  // visitor could update any order's status and trigger a paid
  // Twilio send. Let the throw bubble so a stale-cookie click surfaces
  // an explicit error in the admin UI instead of fail-open silence.
  await requireAdmin(["admin", "manager"]);

  const parsed = z
    .object({
      id: z.uuid(),
      status: z.enum(ORDER_STATUSES),
    })
    .safeParse({
      id: formData.get("id"),
      status: formData.get("status"),
    });
  if (!parsed.success) return;
  const { id, status } = parsed.data;
  const admin = getSupabaseAdminClient();

  // We need the shipping address + items for the WhatsApp send if we
  // end up transitioning into delivered. Read FIRST.
  const { data: beforeRaw } = await admin
    .from("orders")
    .select(
      "status, shipping_address, " +
      "items:order_items(product:products(slug))",
    )
    .eq("id", id)
    .maybeSingle();
  if (!beforeRaw) return;
  const before = beforeRaw as unknown as {
    status: string | null;
    shipping_address: unknown;
    items: Array<{
      product: { slug: string } | Array<{ slug: string }> | null;
    }> | null;
  };

  // Cancelling goes through cancel_order_with_restock (migration 0025):
  // status flip + putting back exactly the stock this order deducted, in
  // one transaction. A plain status write used to strand the stock, so
  // every COD cancellation made products look sold out. Idempotent, and it
  // refuses delivered orders (those come back through returns). Unpaid
  // InstaPay orders are now safe to cancel by hand too.
  if (status === "cancelled") {
    if (before.status === "delivered") {
      console.warn(`[orders/${id}] cancel refused — delivered orders are handled as returns.`);
      return;
    }
    const { error } = await admin.rpc("cancel_order_with_restock", { p_order_id: id });
    if (error) {
      // Throw so the admin sees it failed instead of a silently unchanged row.
      throw new Error(`Cancel failed: ${error.message}`);
    }
    revalidateProduct();
    revalidatePath("/admin/orders");
    revalidatePath(`/admin/orders/${id}`);
    revalidatePath("/admin/stock");
    return;
  }

  // Atomic transition: only one writer can flip `pending → delivered`
  // because the WHERE clause requires the old status to be different.
  // This collapses the previous read-then-write race that allowed
  // double-clicks to fire two WhatsApp messages.
  //
  // `.neq("status", "cancelled")` on every branch: a cancelled order
  // (admin cancel or InstaPay expiry — the latter already restocked)
  // must never be resurrected by the dropdown, because nothing would
  // re-deduct its stock.
  let transitionedToDelivered = false;
  if (status === "delivered") {
    const { data: updated } = await admin
      .from("orders")
      .update({ status })
      .eq("id", id)
      .neq("status", "delivered")
      .neq("status", "cancelled")
      .select("id")
      .maybeSingle();
    transitionedToDelivered = !!updated;
  } else {
    await admin
      .from("orders")
      .update({ status })
      .eq("id", id)
      .neq("status", "cancelled");
    if (status === "shipped") await recordCourierHandover(id);
  }

  if (transitionedToDelivered) {
    await sendDeliveryWhatsAppBestEffort(id, {
      shipping_address: before.shipping_address,
      items: before.items,
    });
  }

  revalidatePath("/admin/orders");
  revalidatePath(`/admin/orders/${id}`);
  revalidatePath("/admin");
}

/**
 * "Handed to the courier": the delivery clock (1–2 days outside Cairo and Giza) starts now. Stamps
 * orders.shipped_at once (a repeat click keeps the first time) and writes the
 * customer-facing expected date + courier name into cod_tracking, keeping
 * any courier/tracking number the admin already typed.
 */
async function recordCourierHandover(id: string): Promise<void> {
  const admin = getSupabaseAdminClient();
  const now = new Date().toISOString();
  await admin
    .from("orders")
    .update({ shipped_at: now })
    .eq("id", id)
    .is("shipped_at", null)
    .neq("status", "cancelled");
  const { data: order } = await admin
    .from("orders")
    .select("shipped_at, status")
    .eq("id", id)
    .maybeSingle();
  if (!order?.shipped_at || order.status === "cancelled") return;
  const { data: existing } = await admin
    .from("cod_tracking")
    .select("courier_name")
    .eq("order_id", id)
    .maybeSingle();
  await admin.from("cod_tracking").upsert(
    {
      order_id: id,
      courier_name: existing?.courier_name || COURIER_NAME,
      estimated_delivery: cairoDateISO(deliveryDeadline(order.shipped_at)),
      last_updated: now,
    },
    { onConflict: "order_id" },
  );
}

/** One-click "handed to the courier" from the order page. */
export async function markHandedToCourier(formData: FormData): Promise<void> {
  await requireAdmin(["admin", "manager"]);
  const parsed = z.object({ id: z.uuid() }).safeParse({ id: formData.get("id") });
  if (!parsed.success) return;
  const { id } = parsed.data;
  const admin = getSupabaseAdminClient();
  // Only from the pre-shipping states: never resurrects a cancelled order or
  // moves a delivered one backwards.
  const { data: moved } = await admin
    .from("orders")
    .update({ status: "shipped" })
    .eq("id", id)
    .in("status", ["confirmed", "processing"])
    .select("id")
    .maybeSingle();
  if (moved) await recordCourierHandover(id);
  revalidatePath("/admin/orders");
  revalidatePath(`/admin/orders/${id}`);
  revalidatePath("/admin");
}

async function sendDeliveryWhatsAppBestEffort(
  orderId: string,
  raw: {
    shipping_address: unknown;
    items: unknown;
  },
): Promise<void> {
  const address = (raw.shipping_address ?? {}) as ShippingAddressShape;
  const phone = address.phone?.trim();
  const name = address.name?.trim();
  // Don't send a "Hi (generic)" greeting — skip rather than send an
  // anonymous message that looks like spam and risks WABA flagging.
  if (!phone || !name) return;
  const items = (raw.items ?? []) as Array<{
    product:
      | { slug: string }
      | Array<{ slug: string }>
      | null;
  }>;
  const firstSlug = items
    .map((it) => (Array.isArray(it.product) ? it.product[0]?.slug : it.product?.slug))
    .find(Boolean);
  if (!firstSlug) return;
  const locale: Locale = address.locale === "en" ? "en" : "ar";
  const body = buildPostDeliveryMessage({
    locale,
    name,
    productSlug: firstSlug,
  });
  const res = await sendWhatsApp({ to: phone, body });
  if (!res.ok) {
    console.warn(
      `[orders/${orderId}] WhatsApp post-delivery prompt failed:`,
      res.error,
    );
  }
}

// ─── Reopen a cancelled order (0035) ─────────────────────────────────

/** Where a cancelled order can be sent back to: anywhere before delivery. */
const REOPEN_STATUSES = ["pending", "confirmed", "processing", "shipped", "out_for_delivery"] as const;

export type ReopenResult =
  | { ok: true; status: OrderStatus; movedFromPending: boolean }
  | { ok: false; reason: "stock"; item: string; have: number; need: number }
  | { ok: false; reason: "gone" | "not_cancelled" | "invalid" | "unavailable" };

/**
 * Takes back a cancellation (owner, 2026-12-18). The cancel put the stock
 * back, so reopen_cancelled_order takes it out again in the same
 * transaction as the status change, or refuses and changes nothing when a
 * piece has sold out since. An unpaid InstaPay order lands on "confirmed",
 * not "pending": the expiry sweep would cancel a pending one again at once.
 */
export async function reopenCancelledOrder(input: { orderId: string; status: string }): Promise<ReopenResult> {
  await requireAdmin(["admin", "manager"]);
  const parsed = z
    .object({ orderId: z.uuid(), status: z.enum(REOPEN_STATUSES) })
    .safeParse(input);
  if (!parsed.success) return { ok: false, reason: "invalid" };
  const { orderId, status } = parsed.data;

  const {
    data: { user },
  } = await (await createSupabaseServerClient()).auth.getUser();
  const admin = getSupabaseAdminClient();
  const { data, error } = await admin.rpc("reopen_cancelled_order", {
    p_order_id: orderId,
    p_status: status,
    p_by: user?.id ?? null,
  });

  if (error) {
    if (error.message.includes("is not cancelled")) return { ok: false, reason: "not_cancelled" };
    if (error.code === "P0002") return { ok: false, reason: "gone" };
    const short = /has (-?\d+) in stock, needs (\d+)/.exec(error.message);
    if (short) {
      const { data: v } = await admin
        .from("product_variants")
        .select("color_ar, size_label_ar, product:products(name_ar)")
        .eq("id", error.hint ?? "")
        .maybeSingle();
      const row = v as unknown as {
        color_ar: string | null;
        size_label_ar: string | null;
        product: { name_ar: string } | null;
      } | null;
      const item = row
        ? [row.product?.name_ar, row.color_ar, row.size_label_ar].filter(Boolean).join(" · ")
        : "";
      return { ok: false, reason: "stock", item, have: Number(short[1]), need: Number(short[2]) };
    }
    console.error(`[orders/${orderId}] reopen failed:`, error.message);
    return { ok: false, reason: "unavailable" };
  }

  const reopened = Array.isArray(data) ? data[0] : null;
  revalidateProduct();
  revalidatePath("/admin/orders");
  revalidatePath(`/admin/orders/${orderId}`);
  revalidatePath("/admin/stock");
  revalidatePath("/admin");
  const finalStatus = (reopened?.new_status ?? status) as OrderStatus;
  return { ok: true, status: finalStatus, movedFromPending: status === "pending" && finalStatus !== "pending" };
}

// ─── Manual discount (0035) ──────────────────────────────────────────

export type ManualDiscountResult =
  | { ok: true; total: number; refund: number; owed: number }
  | { ok: false; reason: "invalid" | "too_much" | "locked" | "changed" | "unavailable"; room?: number };

const manualDiscountSchema = z.object({
  orderId: z.uuid(),
  mode: z.enum(["percent", "amount"]),
  value: z.number(),
  note: z.string().trim().max(MANUAL_DISCOUNT_NOTE_MAX).optional(),
});

/**
 * Sets (or with 0, removes) the owner's own discount on an online order,
 * before it goes to the courier: a shopper mistyped their code, say. The
 * total and the COD fee move with it in ONE conditional UPDATE that only
 * matches the order as it was read, so two tabs can't both apply theirs on
 * top of each other. A paid InstaPay order is allowed; the result says how
 * much to send back.
 */
export async function setManualDiscount(input: {
  orderId: string;
  mode: ManualDiscountMode;
  value: number;
  note?: string;
}): Promise<ManualDiscountResult> {
  await requireAdmin(["admin", "manager"]);
  const parsed = manualDiscountSchema.safeParse(input);
  if (!parsed.success) return { ok: false, reason: "invalid" };
  const { orderId, mode, value, note } = parsed.data;

  const admin = getSupabaseAdminClient();
  const { data: order, error: readErr } = await admin
    .from("orders")
    .select(
      "status, payment_method, payment_status, subtotal, discount_amount, loyalty_discount, manual_discount, cod_fee, total",
    )
    .eq("id", orderId)
    .maybeSingle();
  if (readErr || !order) return { ok: false, reason: "unavailable" };
  if (!canSetManualDiscount(order)) return { ok: false, reason: "locked" };

  const amount = manualDiscountAmount(mode, value, order.subtotal);
  if (amount === null) return { ok: false, reason: "invalid" };
  const room = manualDiscountRoom(order);
  if (amount > room) return { ok: false, reason: "too_much", room };

  const totals = totalsWithManualDiscount(order, amount);
  const {
    data: { user },
  } = await (await createSupabaseServerClient()).auth.getUser();
  const { data: saved, error } = await admin
    .from("orders")
    .update({
      manual_discount: amount,
      manual_discount_note: amount > 0 ? note || null : null,
      manual_discount_by: amount > 0 ? (user?.id ?? null) : null,
      manual_discount_at: amount > 0 ? new Date().toISOString() : null,
      total: totals.total,
      cod_fee: totals.codFee,
    })
    .eq("id", orderId)
    .eq("total", order.total)
    .eq("manual_discount", order.manual_discount ?? 0)
    .in("status", [...MANUAL_DISCOUNT_STATUSES])
    .select("id")
    .maybeSingle();
  if (error) {
    console.error(`[orders/${orderId}] manual discount failed:`, error.message);
    return { ok: false, reason: "unavailable" };
  }
  if (!saved) return { ok: false, reason: "changed" };

  revalidatePath("/admin/orders");
  revalidatePath(`/admin/orders/${orderId}`);
  revalidatePath("/admin");
  return { ok: true, total: totals.total, refund: totals.refund, owed: totals.owed };
}

// ─── Shipping price agreed on the confirmation call (2026-12-28) ─────

export type ShippingFeeResult =
  | { ok: true; total: number; refund: number; owed: number }
  | { ok: false; reason: "invalid" | "locked" | "changed" | "unavailable" };

const shippingFeeSchema = z.object({
  orderId: z.uuid(),
  fee: z.number().int().min(0).max(SHIPPING_FEE_MAX),
});

/**
 * Sets the shipping price the owner agreed with the shopper (0 = free),
 * before the order goes to the courier. Checkout leaves it NULL since
 * 2026-12-28. The total moves with it in ONE conditional UPDATE that only
 * matches the order as it was read, so two tabs can't both apply theirs.
 * A paid InstaPay order is allowed; the result says what is owed.
 */
export async function setShippingFee(input: { orderId: string; fee: number }): Promise<ShippingFeeResult> {
  await requireAdmin(["admin", "manager"]);
  const parsed = shippingFeeSchema.safeParse(input);
  if (!parsed.success) return { ok: false, reason: "invalid" };
  const { orderId } = parsed.data;
  const fee = parseShippingFee(parsed.data.fee);
  if (fee === null) return { ok: false, reason: "invalid" };

  const admin = getSupabaseAdminClient();
  const { data: order, error: readErr } = await admin
    .from("orders")
    .select("status, payment_method, payment_status, shipping_fee, cod_fee, total")
    .eq("id", orderId)
    .maybeSingle();
  if (readErr || !order) return { ok: false, reason: "unavailable" };
  if (!canSetShippingFee(order)) return { ok: false, reason: "locked" };

  const totals = totalsWithShippingFee(order, fee);
  let update = admin
    .from("orders")
    .update({ shipping_fee: fee, total: totals.total, cod_fee: totals.codFee })
    .eq("id", orderId)
    .eq("total", order.total)
    .in("status", [...SHIPPING_FEE_STATUSES]);
  update = order.shipping_fee === null ? update.is("shipping_fee", null) : update.eq("shipping_fee", order.shipping_fee);
  const { data: saved, error } = await update.select("id").maybeSingle();
  if (error) {
    console.error(`[orders/${orderId}] shipping fee failed:`, error.message);
    return { ok: false, reason: "unavailable" };
  }
  if (!saved) return { ok: false, reason: "changed" };

  revalidatePath("/admin/orders");
  revalidatePath(`/admin/orders/${orderId}`);
  revalidatePath("/admin");
  return { ok: true, total: totals.total, refund: totals.refund, owed: totals.owed };
}

// ─── COD tracking ────────────────────────────────────────────────────
const codSchema = z.object({
  orderId: z.uuid(),
  courierName: z.string().trim().max(60).optional(),
  trackingNumber: z.string().trim().max(60).optional(),
  currentStatus: z.string().trim().max(60).optional(),
  currentLocation: z.string().trim().max(100).optional(),
});

/**
 * Manually confirm that an InstaPay transfer has landed in Marco's
 * account for the given order. Flips payment_status to 'paid' and,
 * if the order is still 'pending' (never confirmed), advances it to
 * 'confirmed' so the normal fulfilment flow can pick it up.
 *
 * Constraints (defence-in-depth so this can't be misused):
 *   - Admin/manager only.
 *   - Only applies to orders whose payment_method is 'instapay' — a
 *     COD order's "paid" moment is the courier handover, not a
 *     manual admin click, and a card order (once Paymob lands) will
 *     have its payment_status flipped by the webhook, not by hand.
 *   - Requires payment_status to currently be 'pending'; refuses to
 *     re-flip a 'paid' order (idempotent) or reverse a 'refunded'.
 *   - No automatic side effects (no Twilio, no stock movement) —
 *     stock was already reserved at order creation, and the
 *     customer-facing WhatsApp send lives with the delivery flow.
 */
export async function markInstapayPaid(formData: FormData): Promise<void> {
  await requireAdmin(["admin", "manager"]);
  const parsed = z
    .object({ id: z.uuid() })
    .safeParse({ id: formData.get("id") });
  if (!parsed.success) return;
  const { id } = parsed.data;

  const admin = getSupabaseAdminClient();
  const { data: current } = await admin
    .from("orders")
    .select("payment_method, payment_status, status")
    .eq("id", id)
    .maybeSingle();
  if (!current) return;
  if (current.payment_method !== "instapay") return;
  if (current.payment_status !== "pending") return;
  // A cancelled order can't be confirmed as paid — its stock is gone
  // (expiry sweep restocked it). If a transfer arrives for one, that's
  // a manual support case, not a one-click confirm.
  if (current.status === "cancelled") return;

  // Bump the order status too when it's still 'pending' — the admin
  // has now taken the same action a courier's cash-on-delivery would
  // trigger, so the order can move into the fulfilment queue.
  const nextStatus =
    current.status === "pending" ? "confirmed" : current.status;

  await admin
    .from("orders")
    .update({
      payment_status: "paid",
      status: nextStatus,
    })
    .eq("id", id)
    .eq("payment_status", "pending") // race guard
    .neq("status", "cancelled"); // expiry sweep may have won the race

  revalidatePath(`/admin/orders/${id}`);
  revalidatePath("/admin/orders");
  revalidatePath("/admin");
}

export async function saveCodTracking(formData: FormData): Promise<void> {
  await requireAdmin(["admin", "manager"]);
  const parsed = codSchema.safeParse({
    orderId: formData.get("orderId"),
    courierName: formData.get("courierName") || undefined,
    trackingNumber: formData.get("trackingNumber") || undefined,
    currentStatus: formData.get("currentStatus") || undefined,
    currentLocation: formData.get("currentLocation") || undefined,
  });
  if (!parsed.success) return;
  const { orderId, ...rest } = parsed.data;
  const admin = getSupabaseAdminClient();
  await admin
    .from("cod_tracking")
    .upsert(
      {
        order_id: orderId,
        courier_name: rest.courierName || null,
        tracking_number: rest.trackingNumber || null,
        current_status: rest.currentStatus || null,
        current_location: rest.currentLocation || null,
        last_updated: new Date().toISOString(),
      },
      { onConflict: "order_id" },
    );
  revalidatePath(`/admin/orders/${orderId}`);
}
