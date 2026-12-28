/**
 * Pure builders for the commerce parts of Product JSON-LD: price/offer,
 * shipping and returns. Tested in __tests__/offers.test.ts.
 *
 * Prices use the SAME rule as the buy box and checkout
 * (variant.price_override ?? sale_price ?? base_price), so the structured
 * data can never disagree with the visible price (audit T2 — the old schema
 * used the product price and showed 1150 on a page selling at 1,999).
 *
 * Shipping mirrors checkout. Since 2026-12-28 the shipping price is agreed
 * with the shopper on the confirmation call, so the only rate we can state
 * is free shipping from FREE_SHIPPING_THRESHOLD: below it no shippingDetails
 * are claimed (Google's shipping enhancement needs a rate). Delivery: same
 * day in Cairo and Giza (Cairo distribution centre), 1–2 days elsewhere.
 * Returns mirror the refund policy page: 14 days, buyer pays return shipping
 * on change of mind (free for defects).
 */
import { FREE_SHIPPING_THRESHOLD } from "@/lib/checkout/schema";
import { EG_GOVERNORATES } from "@/lib/checkout/governorates";
import { DELIVERY_DAYS_MAX, DELIVERY_DAYS_MIN, isFastGovernorate, type ShippingZone } from "@/lib/shipping/shared";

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

const days = (min: number, max: number) => ({ "@type": "QuantitativeValue", minValue: min, maxValue: max, unitCode: "DAY" });

/** Cairo and Giza: the same day as confirmation, from the Cairo centre. */
const FAST_TIME = { "@type": "ShippingDeliveryTime", handlingTime: days(0, 0), transitTime: days(0, 0) };
/** Every other governorate: 1–2 days from confirmation. */
const DELIVERY_TIME = {
  "@type": "ShippingDeliveryTime",
  handlingTime: days(0, 0),
  transitTime: days(DELIVERY_DAYS_MIN, DELIVERY_DAYS_MAX),
};

const FAST_REGIONS = EG_GOVERNORATES.filter((g) => isFastGovernorate(g.code)).map((g) => g.iso);
const OTHER_REGIONS = EG_GOVERNORATES.filter((g) => !isFastGovernorate(g.code)).map((g) => g.iso);

function detail(value: number, regions: string[], time: Record<string, unknown>): Record<string, unknown> {
  return {
    "@type": "OfferShippingDetails",
    shippingRate: { "@type": "MonetaryAmount", value, currency: "EGP" },
    shippingDestination: { "@type": "DefinedRegion", addressCountry: "EG", addressRegion: regions },
    deliveryTime: time,
  };
}

/** Free shipping nationwide, with the two delivery windows. */
function freeDetails(): Record<string, unknown>[] {
  return [detail(0, FAST_REGIONS, FAST_TIME), detail(0, OTHER_REGIONS, DELIVERY_TIME)];
}

/**
 * Shipping for an item at `price`: free nationwide from the threshold (one
 * entry per delivery window). Below it the price is agreed on the call, so
 * nothing is claimed.
 */
export function shippingDetails(price: number): Record<string, unknown>[] | undefined {
  return price >= FREE_SHIPPING_THRESHOLD ? freeDetails() : undefined;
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
 * examples use, so a 44-variant product doesn't repeat them 44 times.
 * `shippingRefs(price)` mirrors shippingDetails(): the free nodes from the
 * threshold, otherwise undefined (no shipping claim). Only referenced
 * nodes are emitted.
 */
export function offerPolicies(
  baseId: string,
  zones: ReadonlyArray<Pick<ShippingZone, "fee">>,
) {
  const used = new Map<string, Record<string, unknown>>();
  const [fast, other] = freeDetails();
  const free = [
    { "@id": `${baseId}#shipping-free-same-day`, ...fast },
    { "@id": `${baseId}#shipping-free`, ...other },
  ];
  const ret = { "@id": `${baseId}#return-policy`, ...returnPolicy(zones) };
  const ref = (node: Record<string, unknown>) => {
    used.set(node["@id"] as string, node);
    return { "@id": node["@id"] };
  };
  return {
    shippingRefs(price: number): Array<{ "@id": unknown }> | undefined {
      return price >= FREE_SHIPPING_THRESHOLD ? free.map(ref) : undefined;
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
  /** Active shipping areas: only the return policy's typical fee uses them. */
  zones: ReadonlyArray<Pick<ShippingZone, "fee">>;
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
    shippingDetails: shippingDetails(low),
    hasMerchantReturnPolicy: returnPolicy(opts.zones),
  };
  return { "@type": "Offer", price: money(low), ...common };
}

/** Exported for the ProductGroup builder: same number format as buildOffers. */
export const offerPrice = money;
