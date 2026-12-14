/**
 * Pure builders for the commerce parts of Product JSON-LD: price/offer,
 * shipping and returns. Tested in __tests__/offers.test.ts.
 *
 * Prices use the SAME rule as the buy box and checkout
 * (variant.price_override ?? sale_price ?? base_price), so the structured
 * data can never disagree with the visible price (audit T2 — the old schema
 * used the product price and showed 1150 on a page selling at 1,999).
 *
 * Shipping mirrors checkout: the courier's price per area (shipping_zones,
 * 0032), free from FREE_SHIPPING_THRESHOLD; delivered 28–36 h after pickup. Returns mirror the
 * refund policy page: 14 days, buyer pays return shipping on change of mind
 * (free for defects).
 */
import { FREE_SHIPPING_THRESHOLD } from "@/lib/checkout/schema";
import { EG_GOVERNORATES } from "@/lib/checkout/governorates";
import type { ShippingZone } from "@/lib/shipping/shared";

export type OfferVariant = { price_override: number | null; stock_qty: number | null };

export function variantPrices(
  variants: ReadonlyArray<OfferVariant>,
  base: number,
  sale: number | null,
): number[] {
  const fallback = sale ?? base;
  if (variants.length === 0) return [fallback];
  return variants.map((v) => (v.price_override ?? fallback));
}

const money = (n: number) => n.toFixed(2);

const DELIVERY_TIME = {
  "@type": "ShippingDeliveryTime",
  handlingTime: { "@type": "QuantitativeValue", minValue: 0, maxValue: 1, unitCode: "DAY" },
  transitTime: { "@type": "QuantitativeValue", minValue: 1, maxValue: 2, unitCode: "DAY" },
};

function detail(value: number, regions?: string[]): Record<string, unknown> {
  return {
    "@type": "OfferShippingDetails",
    shippingRate: { "@type": "MonetaryAmount", value, currency: "EGP" },
    shippingDestination: {
      "@type": "DefinedRegion",
      addressCountry: "EG",
      ...(regions ? { addressRegion: regions } : {}),
    },
    deliveryTime: DELIVERY_TIME,
  };
}

/**
 * Shipping for an item at `price`: free nationwide from the threshold;
 * otherwise one entry per price tier listing its governorates (a
 * governorate is listed at its cheapest area — the area sits on the address,
 * which structured data can't express). No zones → no shipping claim.
 */
export function shippingDetails(
  price: number,
  zones: ReadonlyArray<Pick<ShippingZone, "governorate_code" | "fee">>,
): Record<string, unknown>[] | undefined {
  if (price >= FREE_SHIPPING_THRESHOLD) return [detail(0)];
  const cheapest = new Map<string, number>();
  for (const z of zones) {
    const fee = Number(z.fee);
    const prev = cheapest.get(z.governorate_code);
    if (prev === undefined || fee < prev) cheapest.set(z.governorate_code, fee);
  }
  const byFee = new Map<number, string[]>();
  for (const g of EG_GOVERNORATES) {
    const fee = cheapest.get(g.code);
    if (fee === undefined) continue;
    byFee.set(fee, [...(byFee.get(fee) ?? []), g.iso]);
  }
  if (byFee.size === 0) return undefined;
  return [...byFee.entries()]
    .sort(([a], [b]) => a - b)
    .map(([fee, regions]) => detail(fee, regions));
}

/** The price most areas pay (the typical return-shipping cost). */
function typicalFee(zones: ReadonlyArray<Pick<ShippingZone, "fee">>): number | null {
  const counts = new Map<number, number>();
  for (const z of zones) counts.set(Number(z.fee), (counts.get(Number(z.fee)) ?? 0) + 1);
  let best: number | null = null;
  for (const [fee, n] of counts) {
    if (best === null || n > counts.get(best)! || (n === counts.get(best)! && fee < best)) best = fee;
  }
  return best;
}

/**
 * 14 days; on a change of mind the buyer pays the return leg, which costs
 * the same as shipping to their area — the typical area price stands in
 * for it here. Without zones, no amount is claimed.
 */
export function returnPolicy(
  zones: ReadonlyArray<Pick<ShippingZone, "fee">>,
): Record<string, unknown> {
  const fee = typicalFee(zones);
  return {
    "@type": "MerchantReturnPolicy",
    applicableCountry: "EG",
    returnPolicyCategory: "https://schema.org/MerchantReturnFiniteReturnWindow",
    merchantReturnDays: 14,
    returnMethod: "https://schema.org/ReturnByMail",
    returnFees: "https://schema.org/ReturnShippingFees",
    ...(fee !== null
      ? { returnShippingFeesAmount: { "@type": "MonetaryAmount", value: fee, currency: "EGP" } }
      : {}),
  };
}

/**
 * Shipping and return nodes defined ONCE per page and referenced by `@id`
 * from every variant's Offer — the pattern Google's product-variants
 * examples use, so a 44-variant product doesn't repeat nine shipping tiers
 * 44 times. `refsFor(price)` mirrors shippingDetails(): free nationwide
 * from the threshold, otherwise every area tier; undefined when no areas
 * are known (no shipping claim). Only referenced nodes are emitted.
 */
export function offerPolicies(
  baseId: string,
  zones: ReadonlyArray<Pick<ShippingZone, "governorate_code" | "fee">>,
) {
  const used = new Map<string, Record<string, unknown>>();
  const tiers = (shippingDetails(0, zones) ?? []).map((t) => ({
    "@id": `${baseId}#shipping-area-${(t.shippingRate as { value: number }).value}`,
    ...t,
  }));
  const free = { "@id": `${baseId}#shipping-free`, ...detail(0) };
  const ret = { "@id": `${baseId}#return-policy`, ...returnPolicy(zones) };
  const ref = (node: Record<string, unknown>) => {
    used.set(node["@id"] as string, node);
    return { "@id": node["@id"] };
  };
  return {
    shippingRefs(price: number): Array<{ "@id": unknown }> | undefined {
      if (price >= FREE_SHIPPING_THRESHOLD) return [ref(free)];
      return tiers.length > 0 ? tiers.map(ref) : undefined;
    },
    returnRef: () => ref(ret),
    /** The nodes referenced so far — append them to the page's @graph. */
    nodes: () => [...used.values()],
  };
}

/**
 * The Offer for a single-variant (or variant-less) product. Products whose
 * sizes/colours differ are emitted as a ProductGroup with one Offer per
 * variant instead (lib/seo/jsonld.ts): Google's merchant listings require
 * an Offer, not an AggregateOffer. If prices still differ here (should not
 * happen — callers route multi-variant products to the group), the lowest
 * price is used, matching the "from" price on product cards.
 */
export function buildOffers(opts: {
  url: string;
  variants: ReadonlyArray<OfferVariant>;
  base: number;
  sale: number | null;
  sellerName: string;
  /** Active shipping areas; empty leaves shippingDetails out. */
  zones: ReadonlyArray<Pick<ShippingZone, "governorate_code" | "fee">>;
}): Record<string, unknown> {
  const prices = variantPrices(opts.variants, opts.base, opts.sale);
  const low = Math.min(...prices);
  const inStock = opts.variants.length === 0 || opts.variants.some((v) => (v.stock_qty ?? 0) > 0);
  const common = {
    url: opts.url,
    priceCurrency: "EGP",
    availability: inStock ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
    itemCondition: "https://schema.org/NewCondition",
    seller: { "@type": "Organization", name: opts.sellerName },
    shippingDetails: shippingDetails(low, opts.zones),
    hasMerchantReturnPolicy: returnPolicy(opts.zones),
  };
  return { "@type": "Offer", price: money(low), ...common };
}

/** Exported for the ProductGroup builder: same number format as buildOffers. */
export const offerPrice = money;
