/** Pure helpers shared by the client loader and the server consent paths. */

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
