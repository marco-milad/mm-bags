/**
 * A discount the owner sets by hand on an online order after it arrives
 * (owner, 2026-12-18): a shopper mistyped their code, say. Pure, shared by
 * the admin form's preview and the server action that saves it, so both
 * show the same total. Tested in __tests__/manual-discount.test.ts.
 *
 * It sits next to the coupon's discount_amount (0035: orders.manual_discount)
 * and comes off the products only, never the shipping. The total is moved
 * by the change, not rebuilt from scratch, so an order placed under older
 * rules keeps every other line as it was charged. Cash on delivery: the
 * courier's collection fee is worked out again on the new amount, unless the
 * order was placed before there was such a fee.
 */
import { couponDiscount } from "@/lib/coupons/code";
import { codFeeFor } from "@/lib/shipping/shared";
import type { OrderStatus, PaymentMethod, PaymentStatus } from "@/lib/supabase/types";

/** Before the courier has it: after that the amount to collect is on the waybill. */
export const MANUAL_DISCOUNT_STATUSES: ReadonlyArray<OrderStatus> = ["pending", "confirmed", "processing"];
export const MANUAL_DISCOUNT_NOTE_MAX = 200;

export type ManualDiscountMode = "percent" | "amount";

export type ManualDiscountOrder = {
  status: OrderStatus | null;
  payment_method: PaymentMethod;
  payment_status: PaymentStatus;
  subtotal: number;
  discount_amount: number | null;
  loyalty_discount: number | null;
  manual_discount: number | null;
  cod_fee: number | null;
  total: number;
};

export function canSetManualDiscount(o: Pick<ManualDiscountOrder, "status">): boolean {
  return MANUAL_DISCOUNT_STATUSES.includes(o.status ?? "pending");
}

/** Most it can be: the products, less the other discounts already on them. */
export function manualDiscountRoom(o: ManualDiscountOrder): number {
  return Math.max(0, Number(o.subtotal) - Number(o.discount_amount ?? 0) - Number(o.loyalty_discount ?? 0));
}

/**
 * Pounds off for what was typed: a percentage of the products (rounded like
 * a coupon), or an amount in whole pounds. 0 takes the discount off. Null
 * for anything that isn't a sensible number.
 */
export function manualDiscountAmount(mode: ManualDiscountMode, value: number, subtotal: number): number | null {
  if (!Number.isFinite(value) || value < 0) return null;
  if (mode === "percent") {
    if (!Number.isInteger(value) || value > 100) return null;
    return couponDiscount(Number(subtotal), value);
  }
  return Number.isInteger(value) ? value : null;
}

export type ManualDiscountTotals = {
  total: number;
  codFee: number;
  /** New total minus old: negative when the price went down. */
  change: number;
  /** Already paid in full (InstaPay): what to send back, or to ask for. */
  refund: number;
  owed: number;
};

/** The order's money after its manual discount goes from what it is to `next`. */
export function totalsWithManualDiscount(o: ManualDiscountOrder, next: number): ManualDiscountTotals {
  const total = Number(o.total);
  const codFee = Number(o.cod_fee ?? 0);
  const beforeFee = total - codFee + Number(o.manual_discount ?? 0) - next;
  const newFee = o.payment_method === "cod" && codFee > 0 ? codFeeFor(beforeFee) : codFee;
  const newTotal = beforeFee + newFee;
  const change = newTotal - total;
  const paid = o.payment_status === "paid";
  return {
    total: newTotal,
    codFee: newFee,
    change,
    refund: paid && change < 0 ? -change : 0,
    owed: paid && change > 0 ? change : 0,
  };
}
