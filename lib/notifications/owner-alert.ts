import "server-only";

import { emailFrom, getResend } from "@/lib/email";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";
import { hitLimit } from "@/lib/security/rate-limit";
import { SITE_URL } from "@/lib/seo/site";
import { couponAlert } from "./coupon-alert";
import { orderAlert } from "./order-alert";

/**
 * Alerts to the store owner's phone. Two independent channels, each used
 * only when its env vars are set:
 *
 *   Telegram — TELEGRAM_BOT_TOKEN + TELEGRAM_CHAT_ID. Instant push, free,
 *              needs no domain.
 *   Email    — OWNER_ALERT_EMAIL (with the existing RESEND_API_KEY /
 *              EMAIL_FROM). Deliberately not ADMIN_EMAIL: that is the admin
 *              login, and its mailbox doesn't exist yet.
 *
 * Never throws and never logs the token or the message. Returns true when at
 * least one channel accepted it, so callers with no other record of the
 * message (the contact form) can tell the sender it failed.
 */
export async function sendOwnerAlert(alert: {
  subject: string;
  text: string;
  /** Email only: where "reply" should go. */
  replyTo?: string;
}): Promise<boolean> {
  const results = await Promise.all([sendTelegram(alert.text), sendEmail(alert)]);
  if (results.every((r) => r === "off")) {
    console.warn("[owner-alert] no channel configured (TELEGRAM_BOT_TOKEN/TELEGRAM_CHAT_ID or OWNER_ALERT_EMAIL).");
  }
  return results.includes("sent");
}

type Outcome = "sent" | "failed" | "off";

async function sendTelegram(text: string): Promise<Outcome> {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
  const chatId = process.env.TELEGRAM_CHAT_ID?.trim();
  if (!token || !chatId) return "off";
  try {
    const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      // Plain text (no parse_mode): customer-typed names can't break markup.
      body: JSON.stringify({
        chat_id: chatId,
        text: text.slice(0, 4000),
        link_preview_options: { is_disabled: true },
      }),
      signal: AbortSignal.timeout(8_000),
    });
    if (res.ok) return "sent";
    const body = (await res.json().catch(() => null)) as { description?: string } | null;
    console.error(`[owner-alert] telegram ${res.status}: ${body?.description ?? "unknown error"}`);
  } catch (err) {
    // The URL contains the token: log the error name only.
    console.error("[owner-alert] telegram failed:", err instanceof Error ? err.name : "unknown");
  }
  return "failed";
}

async function sendEmail(alert: { subject: string; text: string; replyTo?: string }): Promise<Outcome> {
  const to = process.env.OWNER_ALERT_EMAIL?.trim();
  if (!to || !process.env.RESEND_API_KEY) return "off";
  try {
    const { error } = await getResend().emails.send({
      from: emailFrom(),
      to,
      subject: alert.subject,
      text: alert.text,
      ...(alert.replyTo ? { replyTo: alert.replyTo } : {}),
    });
    if (!error) return "sent";
    console.error("[owner-alert] email failed:", error.message);
  } catch (err) {
    console.error("[owner-alert] email failed:", err instanceof Error ? err.message : "unknown");
  }
  return "failed";
}

/** Called through after() once an order has fully committed. Never throws. */
export async function notifyNewOrder(orderId: string): Promise<void> {
  try {
    const { data, error } = await getSupabaseAdminClient()
      .from("orders")
      // "*": coupon_code and other late columns must not break the alert.
      .select("*, items:order_items(qty, snapshot_name, variant:product_variants(color_ar, size_label_ar, size_inches))")
      .eq("id", orderId)
      .single();
    if (error || !data) {
      console.error("[owner-alert] order not readable:", error?.message);
      return;
    }
    const o = data as unknown as {
      id: string;
      order_number: string;
      payment_method: "cod" | "instapay" | "card";
      total: number;
      coupon_code?: string | null;
      shipping_address: { name?: string; governorate?: string } | null;
      items: {
        qty: number;
        snapshot_name: string | null;
        variant: { color_ar: string | null; size_label_ar: string | null; size_inches: number | null } | null;
      }[];
    };
    await sendOwnerAlert(
      orderAlert(
        {
          id: o.id,
          orderNumber: o.order_number,
          customerName: o.shipping_address?.name ?? null,
          governorate: o.shipping_address?.governorate ?? null,
          paymentMethod: o.payment_method,
          total: Number(o.total),
          couponCode: o.coupon_code ?? null,
          items: o.items.map((i) => ({
            name: i.snapshot_name,
            qty: i.qty,
            color: i.variant?.color_ar ?? null,
            option:
              i.variant?.size_label_ar ??
              (i.variant?.size_inches != null ? `${i.variant.size_inches} بوصة` : null),
          })),
        },
        SITE_URL,
      ),
    );
  } catch (err) {
    console.error("[owner-alert] notifyNewOrder failed:", err instanceof Error ? err.message : err);
  }
}

/** Called through after() once a first-order coupon was requested. Never throws. */
export async function notifyCouponRequest(requestId: string): Promise<void> {
  try {
    if (!(await hitLimit("couponAlertsPerDay", "all")).ok) {
      console.warn("[owner-alert] coupon alert skipped: daily cap reached.");
      return;
    }
    const { data, error } = await getSupabaseAdminClient()
      .from("coupon_requests")
      .select("id, phone, product:products(name_ar)")
      .eq("id", requestId)
      .single();
    if (error || !data) {
      console.error("[owner-alert] coupon request not readable:", error?.message);
      return;
    }
    await sendOwnerAlert(
      couponAlert({ id: data.id, phone: data.phone, productName: data.product?.name_ar ?? null }, SITE_URL),
    );
  } catch (err) {
    console.error("[owner-alert] notifyCouponRequest failed:", err instanceof Error ? err.message : err);
  }
}
