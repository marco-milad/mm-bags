/**
 * The shipping price the owner sets on an online order once he has agreed
 * it with the shopper on the confirmation call. Since 2026-12-28 checkout no
 * longer adds shipping, so a new order arrives with shipping_fee NULL (or 0
 * when it ships free). Pure, shared by the admin form's preview and the
 * server action that saves it, so both show the same total. Tested in
 * __tests__/shipping-fee.test.ts.
 *
 * Like the manual discount, the total is moved by the change, not rebuilt,
 * so every other line stays as it was charged. An older COD order that
 * carries the courier's collection fee gets that fee worked out again on
 * the new amount; new orders carry none.
 */
import { codFeeFor } from "@/lib/shipping/shared";
import { MANUAL_DISCOUNT_STATUSES } from "@/lib/orders/manual-discount";
import type { OrderStatus, PaymentMethod, PaymentStatus } from "@/lib/supabase/types";

/** Before the courier has it: after that the amount to collect is on the waybill. */
export const SHIPPING_FEE_STATUSES: ReadonlyArray<OrderStatus> = MANUAL_DISCOUNT_STATUSES;
/** A sanity ceiling: no area costs anywhere near this. */
export const SHIPPING_FEE_MAX = 2000;

export type ShippingFeeOrder = {
  status: OrderStatus | null;
  payment_method: PaymentMethod;
  payment_status: PaymentStatus;
  /** NULL = not agreed yet. */
  shipping_fee: number | null;
  cod_fee: number | null;
  total: number;
};

export function canSetShippingFee(o: Pick<ShippingFeeOrder, "status">): boolean {
  return SHIPPING_FEE_STATUSES.includes(o.status ?? "pending");
}

/** Whole pounds from 0 (free) to SHIPPING_FEE_MAX; null for anything else. */
export function parseShippingFee(value: number): number | null {
  if (!Number.isInteger(value) || value < 0 || value > SHIPPING_FEE_MAX) return null;
  return value;
}

export type ShippingFeeTotals = {
  total: number;
  codFee: number;
  /** New total minus old: positive when the price went up. */
  change: number;
  /** Already paid in full (InstaPay): what to send back, or to ask for. */
  refund: number;
  owed: number;
};

/** The order's money after its shipping goes from what it is to `next`. */
export function totalsWithShippingFee(o: ShippingFeeOrder, next: number): ShippingFeeTotals {
  const total = Number(o.total);
  const codFee = Number(o.cod_fee ?? 0);
  const beforeFee = total - codFee - Number(o.shipping_fee ?? 0) + next;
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
