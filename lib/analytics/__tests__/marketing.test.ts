import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { isMarketingCookie, marketingCookieDomain } from "@/lib/analytics/marketing-cookies";

/**
 * The promise under test: before "Accept", nothing from Google or Meta is
 * loaded. Each case gets a fresh module, because marketing.ts remembers that
 * it has started.
 */
type Env = { host: string; cookie: string; gpc?: boolean };

function stubBrowser({ host, cookie, gpc = false }: Env) {
  const appended: string[] = [];
  vi.stubGlobal("location", { hostname: host, pathname: "/ar" });
  vi.stubGlobal("navigator", { globalPrivacyControl: gpc });
  vi.stubGlobal("document", {
    cookie,
    head: { appendChild: (el: { src: string }) => appended.push(el.src) },
    createElement: () => ({ async: false, src: "" }),
  });
  vi.stubGlobal("window", globalThis);
  return appended;
}

async function freshModule() {
  vi.resetModules();
  return import("@/lib/analytics/marketing");
}

describe("marketing tags", () => {
  beforeEach(() => {
    delete (globalThis as { gtag?: unknown }).gtag;
    delete (globalThis as { fbq?: unknown }).fbq;
    delete (globalThis as { _fbq?: unknown })._fbq;
    delete (globalThis as { dataLayer?: unknown }).dataLayer;
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("loads nothing when the visitor has not answered", async () => {
    const appended = stubBrowser({ host: "2mbags.com", cookie: "" });
    const m = await freshModule();
    expect(m.startMarketing()).toBe(false);
    m.mkViewItem({ id: "p1", price: 100 });
    expect(appended).toEqual([]);
  });

  it("loads nothing after a refusal", async () => {
    const appended = stubBrowser({ host: "2mbags.com", cookie: "mm_consent=rejected" });
    const m = await freshModule();
    expect(m.startMarketing()).toBe(false);
    expect(appended).toEqual([]);
  });

  it("loads nothing when the browser sends Global Privacy Control", async () => {
    const appended = stubBrowser({ host: "2mbags.com", cookie: "mm_consent=accepted", gpc: true });
    const m = await freshModule();
    expect(m.startMarketing()).toBe(false);
    expect(appended).toEqual([]);
  });

  it("loads nothing on previews or localhost, even with consent", async () => {
    const appended = stubBrowser({ host: "mm-bags-git-x.vercel.app", cookie: "mm_consent=accepted" });
    const m = await freshModule();
    expect(m.startMarketing()).toBe(false);
    expect(appended).toEqual([]);
  });

  it("loads gtag.js and fbevents.js once, after consent, on the real domain", async () => {
    const appended = stubBrowser({ host: "2mbags.com", cookie: "a=1; mm_consent=accepted" });
    const m = await freshModule();
    expect(m.startMarketing()).toBe(true);
    expect(m.startMarketing()).toBe(true);
    expect(appended).toEqual([
      "https://www.googletagmanager.com/gtag/js?id=G-Y4ZRMDVXT8",
      "https://connect.facebook.net/en_US/fbevents.js",
    ]);
  });

  it("never puts personal data in the purchase event", async () => {
    stubBrowser({ host: "2mbags.com", cookie: "mm_consent=accepted" });
    vi.stubGlobal("localStorage", { getItem: () => null, setItem: () => {} });
    const m = await freshModule();
    m.startMarketing();
    m.mkPurchase({
      orderId: "00000000-0000-0000-0000-000000000001",
      orderNumber: "MM-1001",
      value: 2350,
      shipping: 90,
      items: [{ id: "p1", name: "Milano 22", price: 2260, qty: 1 }],
    });
    const sent = JSON.stringify((globalThis as { dataLayer?: unknown[] }).dataLayer ?? []);
    expect(sent).toContain("MM-1001");
    expect(sent).not.toMatch(/phone|email|address|"name"/i);
  });

  it("a malformed or 'off' id disables that tool", async () => {
    const m = await freshModule();
    expect(m.pickId("off", "G-Y4ZRMDVXT8", /^G-[A-Z0-9]{4,16}$/)).toBeNull();
    expect(m.pickId("UA-123", "G-Y4ZRMDVXT8", /^G-[A-Z0-9]{4,16}$/)).toBeNull();
    expect(m.pickId(undefined, "G-Y4ZRMDVXT8", /^G-[A-Z0-9]{4,16}$/)).toBe("G-Y4ZRMDVXT8");
  });
});

describe("withdrawing consent clears Google and Meta cookies", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("the next page load removes any that survived, on both host and parent domain", async () => {
    const writes: string[] = [];
    vi.stubGlobal("location", { hostname: "2mbags.com", pathname: "/ar" });
    vi.stubGlobal("document", {
      get cookie() {
        return "mm_consent=rejected; _ga=GA1.1.1; _ga_Y4ZRMDVXT8=GS2.1; _fbp=fb.1.2; mm_cart=x";
      },
      set cookie(v: string) {
        writes.push(v);
      },
    });
    const m = await freshModule();
    m.clearMarketingCookiesWithoutConsent();
    expect(writes.filter((w) => w.endsWith("domain=.2mbags.com")).map((w) => w.split("=")[0]).sort()).toEqual(
      ["_fbp", "_ga", "_ga_Y4ZRMDVXT8"],
    );
    expect(writes.some((w) => w.startsWith("mm_"))).toBe(false);
  });

  it("leaves them alone while consent stands", async () => {
    const writes: string[] = [];
    vi.stubGlobal("location", { hostname: "2mbags.com", pathname: "/ar" });
    vi.stubGlobal("document", {
      get cookie() {
        return "mm_consent=accepted; _ga=GA1.1.1";
      },
      set cookie(v: string) {
        writes.push(v);
      },
    });
    const m = await freshModule();
    m.clearMarketingCookiesWithoutConsent();
    expect(writes).toEqual([]);
  });

  it("recognises their cookies and only theirs", () => {
    for (const n of ["_ga", "_ga_Y4ZRMDVXT8", "_gid", "_fbp", "_fbc"]) expect(isMarketingCookie(n)).toBe(true);
    for (const n of ["mm_vid", "mm_consent", "sb-access-token", "_gat_x"]) expect(isMarketingCookie(n)).toBe(false);
  });

  it("deletes on the parent domain in production, host-only elsewhere", () => {
    expect(marketingCookieDomain("2mbags.com")).toBe("2mbags.com");
    expect(marketingCookieDomain("www.2mbags.com")).toBe("2mbags.com");
    expect(marketingCookieDomain("localhost:3000")).toBeUndefined();
    expect(marketingCookieDomain(null)).toBeUndefined();
  });
});
