/**
 * Single source of truth for site-wide SEO constants.
 *
 * SITE_URL is read from NEXT_PUBLIC_APP_URL when present and falls
 * back to the store's domain, 2mbags.com (since 2026-12-15; the old
 * mm-bags.vercel.app address redirects there). We re-export the parsed URL
 * + helper string so callers don't have to keep re-parsing.
 */
import { FAST_AREA_AR, FAST_AREA_EN } from "@/lib/shipping/shared";

export const SITE_NAME = "M.M Bags";
export const SITE_FOUNDER = "Marco Milad";
export const SITE_LOCALE_DEFAULT = "ar" as const;

export const SITE_URL = (
  process.env.NEXT_PUBLIC_APP_URL ?? "https://2mbags.com"
).replace(/\/+$/, "");

/** Absolute URL builder. Accepts an optional leading slash. */
export function absoluteUrl(path: string): string {
  if (path.startsWith("http")) return path;
  return `${SITE_URL}${path.startsWith("/") ? path : `/${path}`}`;
}

/**
 * Path → canonical + hreflang alternates for Next.js metadata.alternates.
 *
 * Each locale is canonical to ITSELF. The EN pages are real translations,
 * not duplicates: pointing their canonical at /ar told Google and Bing to
 * drop every English page and ignore hreflang (audit T1). x-default stays
 * on Arabic, the storefront default.
 */
export function localeAlternates(
  pathWithinLocale: string,
  locale: "ar" | "en",
): {
  canonical: string;
  languages: Record<string, string>;
} {
  const clean = pathWithinLocale.startsWith("/")
    ? pathWithinLocale
    : `/${pathWithinLocale}`;
  const at = (l: "ar" | "en") => absoluteUrl(`/${l}${clean === "/" ? "" : clean}`);
  return {
    canonical: at(locale),
    languages: { ar: at("ar"), en: at("en"), "x-default": at("ar") },
  };
}

/** Brand description (used by Organization JSON-LD + OG fallbacks). */
// Written as quotable facts (who, where, since when, how to pay, delivery,
// returns): answer engines lift these sentences verbatim, so every claim
// here must match checkout and the policy pages.
export const SITE_DESCRIPTION_AR =
  `M.M Bags (2M Bags) متجر مصري لشنط السفر والضهر واللاب توب من سوهاج من 1998، وليه مركز توزيع في القاهرة. توصيل ${FAST_AREA_AR} في نفس اليوم من تأكيد الطلب، وباقي الـ 27 محافظة خلال يوم أو اتنين، بأسعار شحن بسيطة ومن غير رسوم تحصيل. الدفع عند الاستلام أو InstaPay، إرجاع خلال 14 يوم وضمان سنة.`;
export const SITE_DESCRIPTION_EN =
  `M.M Bags (2M Bags) is an Egyptian travel-bag and backpack store from Sohag, founded in 1998, with a distribution centre in Cairo. Delivery to all 27 governorates: ${FAST_AREA_EN} the same day as confirmation, the rest in 1–2 days, at low shipping rates with no cash-collection fee. Cash on delivery or InstaPay, 14-day returns and a one-year warranty.`;

export type SocialNetwork = "instagram" | "facebook" | "tiktok";

/**
 * The brand's own social accounts. EMPTY on purpose (owner, 2026-12-28): the
 * store has no accounts yet, and the old @mmbags.eg links sent shoppers (and
 * told Google and ChatGPT, via sameAs) to an Instagram account that is not
 * ours. Add each real account here once it exists, e.g.
 *   { network: "instagram", url: "https://instagram.com/<handle>", handle: "@<handle>" }
 * The footer, the desktop side bar, the contact page, Organization sameAs and
 * llms.txt all read this list and show nothing while it is empty.
 */
export const SOCIAL_PROFILES: ReadonlyArray<{ network: SocialNetwork; url: string; handle: string }> = [];

/** Organization sameAs: the profile URLs. */
export const SOCIAL_LINKS: readonly string[] = SOCIAL_PROFILES.map((p) => p.url);
