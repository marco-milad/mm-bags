import { NextResponse } from "next/server";
import { requireStaff } from "@/lib/admin/auth";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

export type OrderWatch = {
  /** Orders still waiting for Marco to confirm. */
  pending: number;
  latest: { id: string; orderNumber: string; total: number; createdAt: string } | null;
  /** Discount requests waiting for a reply (managers and admins only). */
  coupons: { pending: number; latest: { id: string; createdAt: string } | null };
};

/** Polled once a minute by the admin shell to announce new orders and discount requests. */
export async function GET() {
  let role;
  try {
    role = await requireStaff();
  } catch {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }
  const admin = getSupabaseAdminClient();
  const [pending, latest, coupons] = await Promise.all([
    admin.from("orders").select("id", { count: "exact", head: true }).eq("status", "pending"),
    admin
      .from("orders")
      .select("id, order_number, total, created_at")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    // The newest waiting request, and how many wait, in one read.
    role === "cashier"
      ? null
      : admin
          .from("coupon_requests")
          .select("id, requested_at", { count: "exact" })
          .eq("status", "pending")
          .order("requested_at", { ascending: false })
          .limit(1),
  ]);
  if (pending.error || latest.error) {
    return NextResponse.json({ error: "unavailable" }, { status: 503 });
  }
  const o = latest.data;
  // A coupon error (migration 0033 not applied) must not silence new orders.
  const c = coupons?.data?.[0];
  const body: OrderWatch = {
    pending: pending.count ?? 0,
    latest: o
      ? { id: o.id, orderNumber: o.order_number, total: Number(o.total), createdAt: o.created_at }
      : null,
    coupons: {
      pending: coupons?.count ?? 0,
      latest: c ? { id: c.id, createdAt: c.requested_at } : null,
    },
  };
  return NextResponse.json(body, { headers: { "Cache-Control": "no-store" } });
}
