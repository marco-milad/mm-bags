/**
 * True when the request comes from a copy of the site running on a
 * developer's machine. `.env.local` points at the production database, so
 * local testing used to show up in the dashboard as real visitors.
 * The e2e privacy suite needs the rows: it starts the app with
 * ANALYTICS_ALLOW_LOCAL=1.
 */
export function isLocalTraffic(host: string | null): boolean {
  if (process.env.ANALYTICS_ALLOW_LOCAL === "1") return false;
  return /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i.test(host ?? "");
}
