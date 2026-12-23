"use client";

import { useEffect } from "react";
import { mkPurchase, type MarketingItem } from "@/lib/analytics/marketing";

/**
 * Google Analytics / Meta purchase, from the confirmation page.
 *
 * The page renders this only for the browser that placed the order, only for
 * a fresh order (same 30-minute rule as logPurchase) and never for a cancelled
 * one, so a shared or old confirmation link is never credited. mkPurchase adds
 * the consent check and a once-per-browser guard.
 */
export function PurchaseTracker(props: {
  orderId: string;
  orderNumber: string;
  value: number;
  shipping: number;
  items: MarketingItem[];
}) {
  const { orderId } = props;
  useEffect(() => {
    mkPurchase(props);
    // Once per order: the guard is the order id, not the object identity.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orderId]);
  return null;
}
