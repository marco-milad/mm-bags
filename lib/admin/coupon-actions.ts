"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/admin/auth";
import { issueFirstOrderCoupon, phoneHasOrdered } from "@/lib/coupons/server";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";

/** Admin actions for /admin/coupons (first-order discount requests). */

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
