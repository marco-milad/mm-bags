"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/admin/auth";
import { parseManualCoupon, type ManualCouponInput } from "@/lib/coupons/code";
import { issueFirstOrderCoupon, phoneHasOrdered } from "@/lib/coupons/server";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";

/** Admin actions for /admin/coupons (first-order discount requests and codes made by hand). */

export type ReviewResult =
  | { ok: true }
  | { ok: false; reason: "not_first_order" | "used" | "unavailable" };

/**
 * Issues the number's code (14 days from now) and marks the request
 * approved. Safe to repeat: there is one code per number, so a double tap
 * gets the same one. Also renews a code that expired unused, and takes back
 * a rejection.
 */
export async function approveCouponRequest(id: string): Promise<ReviewResult> {
  await requireAdmin(["admin", "manager"]);
  const admin = getSupabaseAdminClient();
  const { data: request } = z.uuid().safeParse(id).success
    ? await admin.from("coupon_requests").select("id, phone").eq("id", id).maybeSingle()
    : { data: null };
  if (!request) return { ok: false, reason: "unavailable" };

  // Checkout would refuse the code, so don't hand out one that can't work.
  const hasOrdered = await phoneHasOrdered(request.phone);
  if (hasOrdered !== false) {
    return { ok: false, reason: hasOrdered ? "not_first_order" : "unavailable" };
  }

  const {
    data: { user },
  } = await (await createSupabaseServerClient()).auth.getUser();
  const issued = await issueFirstOrderCoupon(request.phone, user?.id ?? null);
  if (!issued.ok) return issued;

  const { error } = await admin
    .from("coupon_requests")
    .update({ status: "approved", reviewed_at: new Date().toISOString(), coupon_id: issued.id })
    .eq("id", request.id);
  if (error) {
    console.error("[coupon-actions] approve failed:", error.message);
    return { ok: false, reason: "unavailable" };
  }
  refresh(request.id);
  return { ok: true };
}

export type ManualCouponResult =
  | { ok: true; id: string }
  | {
      ok: false;
      reason: "invalid_phone" | "invalid_percent" | "invalid_days" | "not_first_order" | "used" | "unavailable";
    };

/**
 * A code the owner makes himself (owner, 2026-12-18): any mobile, his
 * percentage and validity, no request from the customer first. Same rules
 * as an approved request (first order only, one code per number, checked at
 * checkout), and filed as an approved request so it sits in the same list
 * with the same WhatsApp buttons. A number that already has an unused code
 * keeps that code with the new percentage and validity. Returns the
 * request's id, for its page.
 */
export async function createManualCoupon(input: ManualCouponInput): Promise<ManualCouponResult> {
  await requireAdmin(["admin", "manager"]);
  const parsed = parseManualCoupon(input);
  if (!parsed.ok) return parsed;
  const { phoneKey, percentOff, validDays, locale } = parsed.terms;

  // Checkout would refuse the code, so don't hand out one that can't work.
  const hasOrdered = await phoneHasOrdered(phoneKey);
  if (hasOrdered !== false) {
    return { ok: false, reason: hasOrdered ? "not_first_order" : "unavailable" };
  }

  const {
    data: { user },
  } = await (await createSupabaseServerClient()).auth.getUser();
  const issued = await issueFirstOrderCoupon(phoneKey, user?.id ?? null, { percentOff, validDays });
  if (!issued.ok) return issued;

  const admin = getSupabaseAdminClient();
  // One request row per number: reuse it if the customer asked on the site
  // before (it then counts as answered), else file one marked 'admin'. The
  // second pass is for a site request for the same number landing meanwhile.
  for (let attempt = 0; attempt < 2; attempt++) {
    const now = new Date().toISOString();
    const { data: existing, error: readErr } = await admin
      .from("coupon_requests")
      .select("id")
      .eq("phone", phoneKey)
      .maybeSingle();
    if (readErr) break;
    const answered = { status: "approved" as const, reviewed_at: now, coupon_id: issued.id, locale };
    const { data: row, error } = existing
      ? await admin.from("coupon_requests").update(answered).eq("id", existing.id).select("id").maybeSingle()
      : await admin
          .from("coupon_requests")
          .insert({ ...answered, phone: phoneKey, requested_at: now, origin: "admin" })
          .select("id")
          .single();
    if (row) {
      refresh(row.id);
      return { ok: true, id: row.id };
    }
    if (error && error.code !== "23505") {
      console.error("[coupon-actions] manual coupon request failed:", error.message);
      break;
    }
  }
  return { ok: false, reason: "unavailable" };
}

/** Only a waiting request can be rejected: an issued code is never orphaned. */
export async function rejectCouponRequest(id: string): Promise<ReviewResult> {
  await requireAdmin(["admin", "manager"]);
  if (!z.uuid().safeParse(id).success) return { ok: false, reason: "unavailable" };
  const { error } = await getSupabaseAdminClient()
    .from("coupon_requests")
    .update({ status: "rejected", reviewed_at: new Date().toISOString() })
    .eq("id", id)
    .eq("status", "pending");
  if (error) {
    console.error("[coupon-actions] reject failed:", error.message);
    return { ok: false, reason: "unavailable" };
  }
  refresh(id);
  return { ok: true };
}

function refresh(id: string) {
  revalidatePath("/admin/coupons");
  revalidatePath(`/admin/coupons/${id}`);
}
