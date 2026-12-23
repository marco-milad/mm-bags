/**
 * Visitor identity: cookie names, attributes, and the visitor upsert.
 *
 * Imported by proxy.ts, so everything here must run on the Edge runtime — no
 * Node built-ins, no Supabase client. The upsert goes straight to PostgREST
 * over fetch.
 *
 * Identity comes from a cookie and never from the client IP. On Vercel,
 * x-forwarded-for and x-vercel-forwarded-for are proxy-supplied, and Egyptian
 * mobile carriers put thousands of subscribers behind one CGNAT address, so an
 * IP+UA hash collapses most of the audience into a handful of identities.
 */

export const VISITOR_COOKIE = "mm_vid";
export const SESSION_COOKIE = "mm_sid";
export const OPTOUT_COOKIE = "mm_optout";
export const CONSENT_COOKIE = "mm_consent";

export const VISITOR_MAX_AGE = 365 * 24 * 60 * 60; // 12 months
export const SESSION_MAX_AGE = 30 * 60; // rolling 30-minute inactivity window
export const OPTOUT_MAX_AGE = 2 * 365 * 24 * 60 * 60;
export const CONSENT_MAX_AGE = 365 * 24 * 60 * 60; // 12 months, then ask again

/**
 * Analytics consent.
 *
 * Three states, and the absence of the cookie is "unknown" — never a yes. A
 * visitor who has not answered is treated exactly like one who said no, so
 * nothing is minted and nothing is stored until they choose.
 *
 * The cookie holds one of these three words and nothing else. No id, no
 * timestamp, no visitor data: the decision is all that needs to persist, and
 * anything more would be personal data stored to justify storing personal
 * data.
 *
 * `rejected` is stored rather than left blank so the banner can tell "said no"
 * from "has not been asked" and stop reappearing on every page.
 */
export type ConsentState = "unknown" | "accepted" | "rejected";

export function readConsent(raw: string | undefined): ConsentState {
  return raw === "accepted" || raw === "rejected" ? raw : "unknown";
}

/**
 * The single question every tracking path asks.
 *
 * Deliberately not `!== "rejected"`: unknown must fail closed. The legacy
 * mm_optout cookie also still vetoes — visitors who used the opt-out link
 * before consent existed keep their choice without having to make it again.
 */
export function trackingAllowed(
  consentRaw: string | undefined,
  optOutRaw: string | undefined,
): boolean {
  return optOutRaw !== "1" && readConsent(consentRaw) === "accepted";
}

/**
 * Google Analytics and Meta Pixel cookies (set only after consent, by their
 * own scripts — see lib/analytics/marketing.ts). Withdrawing consent removes
 * them, so "no" leaves the browser as clean as it was before "yes".
 */
export function isMarketingCookie(name: string): boolean {
  return name === "_ga" || name.startsWith("_ga_") || name === "_gid" || name === "_fbp" || name === "_fbc";
}

/** Both scripts write to the registrable domain (".2mbags.com"), so deletion must name it. */
export function marketingCookieDomain(host: string | null | undefined): string | undefined {
  const h = (host ?? "").split(":")[0].toLowerCase();
  return h === "2mbags.com" || h.endsWith(".2mbags.com") ? "2mbags.com" : undefined;
}

export const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * SameSite=Lax is a requirement, not a preference. Under Strict a visitor
 * arriving from Instagram or Google does not send the cookie on that first
 * cross-site navigation, so we would mint a fresh id and overwrite the real
 * one — every returning visitor from an external link would count as new,
 * which is most of the traffic for a D2C brand.
 *
 * HttpOnly is deliberate: the browser sends both automatically, the frontend
 * never reads them, and there is no XSS surface. It also sidesteps Safari's
 * ITP cap, which applies to JavaScript-set first-party cookies but not to
 * server-set ones.
 *
 * No `domain`: everything here is one origin, so host-only cookies are correct
 * and sendBeacon (which cannot set `credentials`) just works.
 */
export const COOKIE_OPTS = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
};

/**
 * Insert the visitor, or bump last_seen_at if the row already exists.
 *
 * Fire-and-forget by design and never awaited on the request path: analytics
 * must not be able to fail or slow a page load. Called only when a cookie was
 * actually minted, so a visitor inside a live session costs zero database
 * work.
 */
export function touchVisitor(id: string): Promise<void> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return Promise.resolve();

  return fetch(`${url}/rest/v1/analytics_visitors`, {
    method: "POST",
    headers: {
      apikey: key,
      authorization: `Bearer ${key}`,
      "content-type": "application/json",
      // Upsert on the primary key; return nothing.
      prefer: "resolution=merge-duplicates,return=minimal",
    },
    body: JSON.stringify({ id, last_seen_at: new Date().toISOString() }),
  }).then(
    () => undefined,
    () => undefined,
  );
}
