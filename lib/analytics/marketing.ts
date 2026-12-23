/**
 * Google Analytics 4 + Meta Pixel — loaded ONLY after the visitor accepts.
 *
 * The rule this file exists to keep: before "Accept", not one byte goes to
 * Google or Meta. No script tag, no stub, no cookie. A visitor who declines,
 * ignores the banner, sends Global Privacy Control, or is on a preview/local
 * host gets none of it. Every public function here starts by asking.
 *
 * What is sent: page views, product views, add-to-cart, checkout start,
 * purchase (order number + EGP value) and WhatsApp taps, with product ids,
 * names and prices. What is never sent: the customer's name, phone, email or
 * address — Meta's "automatic advanced matching" and "automatic events" are
 * off on the dataset, and autoConfig is turned off here as well so the pixel
 * cannot scrape button text on its own. Google signals and ad storage are off.
 *
 * Owner-approved change set (2026-12-22, seo-engagement/mm-bags/07-changes).
 * Kill switch: set NEXT_PUBLIC_GA4_ID or NEXT_PUBLIC_META_PIXEL_ID to "off"
 * in Vercel and redeploy; the other keeps working.
 */

type Gtag = (...args: unknown[]) => void;
type Fbq = ((...args: unknown[]) => void) & {
  callMethod?: (...args: unknown[]) => void;
  queue?: unknown[];
  push?: unknown;
  loaded?: boolean;
  version?: string;
};

import { isMarketingCookie } from "@/lib/analytics/marketing-cookies";

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: Gtag;
    fbq?: Fbq;
    _fbq?: Fbq;
  }
}

/** A malformed value disables the tool rather than shipping a broken tag. */
export function pickId(raw: string | undefined, fallback: string, shape: RegExp): string | null {
  const v = raw?.trim();
  if (v === "off") return null;
  const id = v || fallback;
  return shape.test(id) ? id : null;
}

// Direct property access, so Next inlines them at build time.
export const GA4_ID = pickId(process.env.NEXT_PUBLIC_GA4_ID, "G-Y4ZRMDVXT8", /^G-[A-Z0-9]{4,16}$/);
export const META_PIXEL_ID = pickId(
  process.env.NEXT_PUBLIC_META_PIXEL_ID,
  "1914861656186521",
  /^\d{10,20}$/,
);

const CURRENCY = "EGP";

/** Production only: previews and localhost must not pollute the store's data. */
function hostAllowed(): boolean {
  const h = location.hostname;
  return h === "2mbags.com" || h === "www.2mbags.com";
}

function consentGranted(): boolean {
  return document.cookie.split("; ").some((c) => c === "mm_consent=accepted");
}

function globalPrivacyControl(): boolean {
  return (navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl === true;
}

let started = false;
let lastMetaPath: string | null = null;

function inject(src: string) {
  const s = document.createElement("script");
  s.async = true;
  s.src = src;
  document.head.appendChild(s);
}

function startGa(id: string) {
  window.dataLayer = window.dataLayer || [];
  // gtag must push the `arguments` object itself, not an array copy.
  window.gtag = function gtag() {
    // eslint-disable-next-line prefer-rest-params
    window.dataLayer!.push(arguments);
  };
  // Analytics only. No ad cookies, no ad personalisation, no Google signals.
  window.gtag("consent", "default", {
    analytics_storage: "granted",
    ad_storage: "denied",
    ad_user_data: "denied",
    ad_personalization: "denied",
  });
  window.gtag("js", new Date());
  // The first page_view comes from this call; later client-side navigations
  // are counted by GA's own history listener (enhanced measurement).
  window.gtag("config", id, { allow_google_signals: false });
  inject(`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(id)}`);
}

function startMeta(id: string) {
  if (!window.fbq) {
    // Meta's base snippet, unrolled: a queueing stub until fbevents.js lands.
    const n: Fbq = function (...args: unknown[]) {
      if (n.callMethod) n.callMethod(...args);
      else n.queue!.push(args);
    };
    n.push = n;
    n.loaded = true;
    n.version = "2.0";
    n.queue = [];
    window.fbq = n;
    window._fbq ??= n;
    inject("https://connect.facebook.net/en_US/fbevents.js");
  }
  // Before init: stop the pixel detecting "events" from button text by itself.
  window.fbq("set", "autoConfig", false, id);
  window.fbq("init", id);
  metaPageView();
}

/**
 * Load the tags if, and only if, the visitor has accepted. Safe to call any
 * number of times; only the first call that passes the checks does anything.
 */
export function startMarketing(): boolean {
  if (started) return true;
  if (typeof window === "undefined") return false;
  if (!GA4_ID && !META_PIXEL_ID) return false;
  if (!hostAllowed() || globalPrivacyControl() || !consentGranted()) return false;
  started = true;
  if (GA4_ID) startGa(GA4_ID);
  if (META_PIXEL_ID) startMeta(META_PIXEL_ID);
  return true;
}

/** GA counts its own page views; Meta needs one per client-side route. */
export function metaPageView() {
  if (!started || !META_PIXEL_ID || !window.fbq) return;
  if (lastMetaPath === location.pathname) return;
  lastMetaPath = location.pathname;
  window.fbq("track", "PageView");
}

export type MarketingItem = {
  id: string;
  name?: string;
  price?: number;
  qty?: number;
};

function gaItems(items: MarketingItem[]) {
  return items.map((i) => ({
    item_id: i.id,
    ...(i.name ? { item_name: i.name } : {}),
    ...(i.price !== undefined ? { price: i.price } : {}),
    quantity: i.qty ?? 1,
  }));
}

function metaContents(items: MarketingItem[]) {
  return {
    content_ids: items.map((i) => i.id),
    content_type: "product",
    contents: items.map((i) => ({ id: i.id, quantity: i.qty ?? 1 })),
  };
}

function valueOf(items: MarketingItem[]): number {
  return items.reduce((sum, i) => sum + (i.price ?? 0) * (i.qty ?? 1), 0);
}

/** Events may come before the deferred load finished; consent still decides. */
function ready(): boolean {
  return started || startMarketing();
}

export function mkViewItem(item: MarketingItem) {
  if (!ready()) return;
  const value = valueOf([item]);
  window.gtag?.("event", "view_item", { currency: CURRENCY, value, items: gaItems([item]) });
  window.fbq?.("track", "ViewContent", {
    ...metaContents([item]),
    ...(item.name ? { content_name: item.name } : {}),
    currency: CURRENCY,
    value,
  });
}

export function mkAddToCart(item: MarketingItem) {
  if (!ready()) return;
  const value = valueOf([item]);
  window.gtag?.("event", "add_to_cart", { currency: CURRENCY, value, items: gaItems([item]) });
  window.fbq?.("track", "AddToCart", { ...metaContents([item]), currency: CURRENCY, value });
}

export function mkBeginCheckout(items: MarketingItem[]) {
  if (!ready() || items.length === 0) return;
  const value = valueOf(items);
  window.gtag?.("event", "begin_checkout", { currency: CURRENCY, value, items: gaItems(items) });
  window.fbq?.("track", "InitiateCheckout", {
    ...metaContents(items),
    num_items: items.reduce((n, i) => n + (i.qty ?? 1), 0),
    currency: CURRENCY,
    value,
  });
}

/**
 * Once per order per browser. GA also de-duplicates on transaction_id and
 * Meta on eventID, but a reload of the confirmation page should not even try.
 */
export function mkPurchase(input: {
  orderId: string;
  orderNumber: string;
  value: number;
  shipping?: number;
  items: MarketingItem[];
}) {
  if (!ready()) return;
  const key = `mm_mkt_purchase_${input.orderId}`;
  try {
    if (localStorage.getItem(key)) return;
    localStorage.setItem(key, "1");
  } catch {
    // Storage blocked: fall back on the platforms' own de-duplication.
  }
  window.gtag?.("event", "purchase", {
    transaction_id: input.orderNumber,
    currency: CURRENCY,
    value: input.value,
    ...(input.shipping !== undefined ? { shipping: input.shipping } : {}),
    items: gaItems(input.items),
  });
  window.fbq?.(
    "track",
    "Purchase",
    { ...metaContents(input.items), currency: CURRENCY, value: input.value },
    { eventID: input.orderId },
  );
}

export function mkContact(placement: string, productId?: string) {
  if (!ready()) return;
  window.gtag?.("event", "whatsapp_click", {
    placement,
    ...(productId ? { item_id: productId } : {}),
    // The tap usually leaves for the WhatsApp app; send it now.
    transport_type: "beacon",
  });
  window.fbq?.("track", "Contact", { content_category: placement });
}

/**
 * Without consent, remove any Google/Meta cookie still on this browser. The
 * server deletes them on opt-out, but GA rewrites its session cookie from the
 * page being left a moment after that response lands; an expired consent can
 * also leave old ones behind. Runs on every page load, costs one cookie read.
 */
export function clearMarketingCookiesWithoutConsent() {
  if (typeof document === "undefined" || consentGranted()) return;
  const names = document.cookie
    .split("; ")
    .map((c) => c.split("=")[0])
    .filter(isMarketingCookie);
  for (const n of names) {
    document.cookie = `${n}=; max-age=0; path=/`;
    document.cookie = `${n}=; max-age=0; path=/; domain=.${location.hostname.replace(/^www\./, "")}`;
  }
}
