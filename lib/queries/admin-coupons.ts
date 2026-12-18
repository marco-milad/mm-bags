import "server-only";

import { requireStaff } from "@/lib/admin/auth";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";
import { couponRequestState, type CouponRequestState } from "@/lib/coupons/code";
import type { CouponRequestOrigin, CouponRequestStatus, OrderStatus } from "@/lib/supabase/types";

/**
 * Admin queries for /admin/coupons — first-order discount requests (0033).
 * One row per mobile number; its code, once approved, is in public.coupons.
 */

export type CouponRequest = {
  id: string;
  /** "01xxxxxxxxx" — the table keeps the last 10 digits. */
  mobile: string;
  locale: "ar" | "en";
  /** 'admin' = the owner made the code from the dashboard (0035). */
  origin: CouponRequestOrigin;
  state: CouponRequestState;
  requested_at: string;
  reviewed_at: string | null;
  /** The product page it was asked from; null = the homepage. */
  product: { slug: string; name_ar: string; name_en: string } | null;
  coupon: {
    code: string;
    percent_off: number;
    expires_at: string | null;
    used_at: string | null;
    order_id: string | null;
    order_number: string | null;
  } | null;
};

const SELECT =
  "id, phone, locale, origin, status, requested_at, reviewed_at, product:products(slug, name_ar, name_en), " +
  "coupon:coupons(code, percent_off, expires_at, used_at, order_id, orders(order_number))";

type Raw = {
  id: string;
  phone: string;
  locale: "ar" | "en";
  origin: CouponRequestOrigin;
  status: CouponRequestStatus;
  requested_at: string;
  reviewed_at: string | null;
  product: CouponRequest["product"];
  coupon:
    | (Omit<NonNullable<CouponRequest["coupon"]>, "order_number"> & {
        orders: { order_number: string } | null;
      })
    | null;
};

function toRequest(r: Raw): CouponRequest {
  return {
    id: r.id,
    mobile: `0${r.phone}`,
    locale: r.locale,
    origin: r.origin === "admin" ? "admin" : "site",
    state: couponRequestState(r),
    requested_at: r.requested_at,
    reviewed_at: r.reviewed_at,
    product: r.product,
    coupon: r.coupon && {
      code: r.coupon.code,
      percent_off: r.coupon.percent_off,
      expires_at: r.coupon.expires_at,
      used_at: r.coupon.used_at,
      order_id: r.coupon.order_id,
      order_number: r.coupon.orders?.order_number ?? null,
    },
  };
}

/** Latest 500, newest first; null before migrations 0033 and 0035 are applied. */
export async function listCouponRequests(filters: {
  q?: string;
  state?: CouponRequestState;
}): Promise<CouponRequest[] | null> {
  await requireStaff();
  let q = getSupabaseAdminClient()
    .from("coupon_requests")
    .select(SELECT)
    .order("requested_at", { ascending: false })
    .limit(500);
  // Any part of the number, written 010…, +20 10… or just its last digits.
  const digits = filters.q?.replace(/\D/g, "").replace(/^(00)?20(?=1)|^0/, "");
  if (digits) q = q.ilike("phone", `%${digits}%`);
  if (filters.state === "pending" || filters.state === "rejected") q = q.eq("status", filters.state);
  else if (filters.state) q = q.eq("status", "approved");

  const { data, error } = await q;
  if (error) {
    console.warn("[admin-coupons] requests unavailable:", error.message);
    return null;
  }
  const rows = (data as unknown as Raw[]).map(toRequest);
  // Used / expired / ready depend on the code and the clock, not the column.
  return filters.state ? rows.filter((r) => r.state === filters.state) : rows;
}

export async function getCouponRequest(id: string): Promise<CouponRequest | null> {
  await requireStaff();
  const { data } = await getSupabaseAdminClient()
    .from("coupon_requests")
    .select(SELECT)
    .eq("id", id)
    .maybeSingle();
  return data ? toRequest(data as unknown as Raw) : null;
}

export type OrderOfNumber = {
  id: string;
  order_number: string;
  status: OrderStatus | null;
  total: number;
  created_at: string;
};

/** Online orders placed with this mobile (guest or account), newest first. */
export async function listOrdersOfMobile(mobile: string): Promise<OrderOfNumber[]> {
  await requireStaff();
  const key = mobile.slice(-10);
  if (!/^\d{10}$/.test(key)) return []; // goes into a filter string
  const { data } = await getSupabaseAdminClient()
    .from("orders")
    .select("id, order_number, status, total, created_at")
    .or(`guest_phone.like.*${key},shipping_address->>phone.like.*${key}`)
    .order("created_at", { ascending: false })
    .limit(20);
  return data ?? [];
}
