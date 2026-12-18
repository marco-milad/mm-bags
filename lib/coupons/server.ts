import "server-only";

import { getSupabaseAdminClient } from "@/lib/supabase/admin";
import {
  FIRST_ORDER_PERCENT_OFF,
  FIRST_ORDER_VALID_DAYS,
  couponExpiry,
  couponPhoneKey,
  couponRejection,
  couponRequestState,
  couponStatus,
  firstOrderStep,
  generateCouponCode,
  type CouponRejection,
  type FirstOrderRefusal,
} from "./code";

export type UsableCoupon = { code: string; percentOff: number; phoneBound: boolean };

/**
 * Read-only check: is `code` (already normalised) redeemable right now, for
 * an order from `phone`? Used for the checkout preview and before pricing an
 * order. It does NOT reserve anything — claimCoupon() is the atomic step.
 */
export async function findUsableCoupon(
  code: string,
  opts: { phone?: string | null } = {},
): Promise<{ ok: true; coupon: UsableCoupon } | { ok: false; reason: CouponRejection }> {
  // "*", not a column list: naming `phone` would fail the whole query (and
  // every newsletter code with it) until migration 0033 is applied.
  const { data, error } = await getSupabaseAdminClient()
    .from("coupons")
    .select("*")
    .eq("code", code)
    .maybeSingle();
  if (error || !data) return { ok: false, reason: "invalid" };

  // Every code is for a first order: a first-order code's own number, or
  // for a newsletter code the number on this order.
  const key = data.phone ?? couponPhoneKey(opts.phone);
  const hasOrdered = key ? await phoneHasOrdered(key) : false;
  if (hasOrdered === null) return { ok: false, reason: "invalid" };
  const reason = couponRejection(data, { phone: opts.phone, hasOrdered });
  if (reason) return { ok: false, reason };
  return {
    ok: true,
    coupon: { code: data.code, percentOff: data.percent_off, phoneBound: !!data.phone },
  };
}

/**
 * Has this number (last 10 digits) an online order that wasn't cancelled?
 * Guests' numbers are in guest_phone, signed-in shoppers' only in the
 * address. Null when the lookup failed, so callers can refuse safely.
 */
export async function phoneHasOrdered(phoneKey: string): Promise<boolean | null> {
  // The value goes into a filter string: digits only, whatever the caller did.
  if (!/^\d{10}$/.test(phoneKey)) return null;
  const { data, error } = await getSupabaseAdminClient()
    .from("orders")
    .select("id")
    .or(`guest_phone.like.*${phoneKey},shipping_address->>phone.like.*${phoneKey}`)
    .neq("status", "cancelled")
    .limit(1);
  if (error) {
    console.error("[coupons] previous-order lookup failed:", error.message);
    return null;
  }
  return data.length > 0;
}

/**
 * The first-order code this number (last 10 digits) could use right now, so
 * checkout can offer it with one tap. Null when there is none.
 */
export async function firstOrderCodeFor(phoneKey: string): Promise<string | null> {
  const { data } = await getSupabaseAdminClient()
    .from("coupons")
    .select("*")
    .eq("phone", phoneKey)
    .maybeSingle();
  if (!data || couponStatus(data) !== "unused") return null;
  return (await phoneHasOrdered(phoneKey)) === false ? data.code : null;
}

// No such column / table: migration 0033 isn't applied yet.
const NOT_MIGRATED = ["42703", "42P01", "PGRST204", "PGRST205"];
let warnedMissingMigration = false;

function unavailable(error: { code?: string; message: string }): { ok: false; reason: "unavailable" } {
  if (error.code && NOT_MIGRATED.includes(error.code)) {
    if (!warnedMissingMigration) {
      warnedMissingMigration = true;
      console.warn("[coupons] first-order coupons are off until migration 0033 is applied.");
    }
  } else {
    console.error("[coupons] first-order coupon failed:", error.message);
  }
  return { ok: false, reason: "unavailable" };
}

type RequestResult =
  /** `newId`: a request the owner hasn't been told about yet. */
  | { ok: true; state: "received"; newId: string | null }
  | { ok: true; state: "ready" }
  | { ok: false; reason: FirstOrderRefusal };

/**
 * Files a request for this number (last 10 digits), or says where the one it
 * already made stands. One row per number: asking twice never adds a second,
 * and an expired code puts the same row back in the queue. The caller has
 * checked that the number hasn't ordered before.
 */
export async function submitCouponRequest(
  phoneKey: string,
  from: { locale: "ar" | "en"; productId: string | null },
): Promise<RequestResult> {
  const admin = getSupabaseAdminClient();
  // Second pass only when a parallel request for the same number won.
  for (let attempt = 0; attempt < 2; attempt++) {
    const { data: existing, error: readErr } = await admin
      .from("coupon_requests")
      .select("id, status, coupon:coupons(used_at, expires_at)")
      .eq("phone", phoneKey)
      .maybeSingle();
    if (readErr) return unavailable(readErr);

    const state = existing && couponRequestState(existing);
    if (state === "pending") return { ok: true, state: "received", newId: null };
    if (state === "ready") return { ok: true, state: "ready" };
    if (state === "used" || state === "rejected") return { ok: false, reason: state };

    const ask = { locale: from.locale, product_id: from.productId };
    const { data: row, error: writeErr } = existing
      ? await admin
          .from("coupon_requests")
          .update({ ...ask, status: "pending", requested_at: new Date().toISOString(), reviewed_at: null })
          .eq("id", existing.id)
          .eq("status", "approved")
          .select("id")
          .maybeSingle()
      : await admin.from("coupon_requests").insert({ ...ask, phone: phoneKey }).select("id").single();
    if (row) return { ok: true, state: "received", newId: row.id };
    if (writeErr && writeErr.code !== "23505") return unavailable(writeErr);
  }
  return unavailable({ message: "gave up after 2 attempts" });
}

type IssueResult =
  | { ok: true; id: string; code: string }
  | { ok: false; reason: "used" | "unavailable" };

/**
 * The code for an approved number (last 10 digits): a new one, the one it
 * already has, or that one renewed if it expired unused. The caller has
 * checked that the number hasn't ordered before.
 *
 * `terms` come from a coupon the owner makes in the dashboard: his
 * percentage and validity. Then a number's unused code is not handed back
 * as it is but rewritten with them (still the same code: one per number).
 */
export async function issueFirstOrderCoupon(
  phoneKey: string,
  createdBy: string | null = null,
  terms?: { percentOff: number; validDays: number },
): Promise<IssueResult> {
  const admin = getSupabaseAdminClient();
  // Every lost race starts over from the read: if a parallel request made
  // this number's row (unique on phone) we return that one; if the random
  // code was taken (unique on code) we draw another.
  for (let attempt = 0; attempt < 3; attempt++) {
    const { data: existing, error: readErr } = await admin
      .from("coupons")
      .select("*")
      .eq("phone", phoneKey)
      .maybeSingle();
    if (readErr) return unavailable(readErr);

    const step = firstOrderStep(existing);
    if (step === "used") return { ok: false, reason: "used" };
    if (step === "reuse" && existing && !terms) return { ok: true, id: existing.id, code: existing.code };

    const offer = {
      // A renewal keeps the code's own percentage (one the owner set by hand
      // stays his); only a brand-new code from a site request gets the offer.
      percent_off: terms?.percentOff ?? existing?.percent_off ?? FIRST_ORDER_PERCENT_OFF,
      expires_at: couponExpiry(new Date(), terms?.validDays ?? FIRST_ORDER_VALID_DAYS).toISOString(),
    };
    const { data: row, error: writeErr } = existing
      ? await admin
          .from("coupons")
          .update(offer)
          .eq("id", existing.id)
          .is("used_at", null)
          .select("id, code")
          .maybeSingle()
      : await admin
          .from("coupons")
          .insert({
            ...offer,
            code: generateCouponCode(),
            phone: phoneKey,
            source: "first_order",
            created_by: createdBy,
          })
          .select("id, code")
          .single();
    if (row) return { ok: true, id: row.id, code: row.code };
    if (writeErr && writeErr.code !== "23505") return unavailable(writeErr);
  }
  return unavailable({ message: "gave up after 3 attempts" });
}

/**
 * Redeems `code` for `orderId` in ONE conditional UPDATE: it only matches
 * while the code is unused and unexpired, so of two orders racing for the
 * same code exactly one gets a row back. Returns false for the loser.
 */
export async function claimCoupon(code: string, orderId: string): Promise<boolean> {
  const now = new Date().toISOString();
  const { data, error } = await getSupabaseAdminClient()
    .from("coupons")
    .update({ used_at: now, order_id: orderId })
    .eq("code", code)
    .is("used_at", null)
    // Quoted: the ISO timestamp's "." and ":" must not be parsed as syntax.
    .or(`expires_at.is.null,expires_at.gt."${now}"`)
    .select("id");
  return !error && (data?.length ?? 0) === 1;
}

/** Gives the code back when the order it was claimed for is rolled back. */
export async function releaseCoupon(orderId: string): Promise<void> {
  const { error } = await getSupabaseAdminClient()
    .from("coupons")
    .update({ used_at: null, order_id: null })
    .eq("order_id", orderId);
  if (error) console.error("[coupons] release failed for order", orderId, error.message);
}
