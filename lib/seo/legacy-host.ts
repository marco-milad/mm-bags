/**
 * The store moved from mm-bags.vercel.app to its own domain (2026-12-15).
 * Every page on the old address answers with a permanent redirect to the same
 * path on the new one, so links already shared — and the ones ChatGPT and
 * Google still hold — keep working and pass their signals on.
 *
 * Kept out of the redirect:
 *   - /api/*: scheduled jobs and beacons from tabs opened before the move;
 *   - /auth/callback: a sign-in started on the old address must finish there,
 *     because its PKCE cookie lives on that host.
 * Preview deployments have other hostnames and are never touched. Pure, so
 * it is tested in __tests__/legacy-host.test.ts.
 */
export const LEGACY_HOSTS: ReadonlySet<string> = new Set(["mm-bags.vercel.app"]);

/** `host` is the Host header the visitor sent (request.nextUrl can carry the
 *  server's own name instead); any port is ignored. */
export function legacyHostRedirect(requestUrl: URL, host: string | null, siteUrl: string): URL | null {
  const hostname = (host ?? requestUrl.host).split(":")[0].toLowerCase();
  if (!LEGACY_HOSTS.has(hostname)) return null;
  let target: URL;
  try {
    target = new URL(siteUrl);
  } catch {
    return null;
  }
  // Never redirect a host to itself (e.g. SITE_URL not switched yet).
  if (target.hostname === hostname) return null;
  const path = requestUrl.pathname;
  if (path.startsWith("/api/") || path === "/api" || path === "/auth/callback") return null;
  target.pathname = path;
  target.search = requestUrl.search;
  target.hash = "";
  return target;
}
