import { describe, expect, it } from "vitest";
import { legacyHostRedirect } from "../legacy-host";

const SITE = "https://2mbags.com";
const go = (url: string, site = SITE) => legacyHostRedirect(new URL(url), new URL(url).host, site)?.toString() ?? null;

describe("legacyHostRedirect", () => {
  it("sends every page on the old address to the same page on the new one", () => {
    expect(go("https://mm-bags.vercel.app/")).toBe("https://2mbags.com/");
    expect(go("https://mm-bags.vercel.app/ar/products/bs-050-4-piece-luggage-set")).toBe(
      "https://2mbags.com/ar/products/bs-050-4-piece-luggage-set",
    );
    // ChatGPT's links carry utm_source: it must survive for the AI channel.
    expect(go("https://mm-bags.vercel.app/ar/catalog/travel-bags?utm_source=chatgpt.com")).toBe(
      "https://2mbags.com/ar/catalog/travel-bags?utm_source=chatgpt.com",
    );
    expect(go("https://mm-bags.vercel.app/sitemap.xml")).toBe("https://2mbags.com/sitemap.xml");
  });

  it("leaves APIs and the sign-in callback on the old address", () => {
    expect(go("https://mm-bags.vercel.app/api/cron/expire-instapay")).toBeNull();
    expect(go("https://mm-bags.vercel.app/api/events/anon")).toBeNull();
    expect(go("https://mm-bags.vercel.app/auth/callback?code=abc")).toBeNull();
  });

  it("goes by the Host header the visitor sent, not the server's own URL", () => {
    const internal = new URL("http://localhost:3000/ar/faq?x=1");
    expect(legacyHostRedirect(internal, "mm-bags.vercel.app", SITE)?.toString()).toBe("https://2mbags.com/ar/faq?x=1");
    expect(legacyHostRedirect(internal, "MM-BAGS.vercel.app:443", SITE)?.toString()).toBe("https://2mbags.com/ar/faq?x=1");
    expect(legacyHostRedirect(internal, null, SITE)).toBeNull();
  });

  it("never touches the new domain, previews or a site still on the old address", () => {
    expect(go("https://2mbags.com/ar")).toBeNull();
    expect(go("https://mm-bags-git-feature-marco.vercel.app/ar")).toBeNull();
    expect(go("http://localhost:3000/ar")).toBeNull();
    expect(go("https://mm-bags.vercel.app/ar", "https://mm-bags.vercel.app")).toBeNull();
    expect(go("https://mm-bags.vercel.app/ar", "not a url")).toBeNull();
  });
});
