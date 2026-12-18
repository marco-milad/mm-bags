import { describe, expect, it } from "vitest";
import { couponMessage, firstOrderCodeText, firstOrderGreetingText, gmailComposeUrl } from "@/lib/coupons/share";
import { customerWhatsappHref } from "@/lib/orders/share";

describe("couponMessage", () => {
  const base = { code: "MM-ABC234", percentOff: 10, expiresAt: "2026-12-26T10:00:00Z", siteUrl: "https://mm-bags.vercel.app/" };

  it("Arabic message has the code, the expiry and the shop link", () => {
    const m = couponMessage({ ...base, locale: "ar" });
    expect(m.subject).toContain("10");
    expect(m.body).toContain("MM-ABC234");
    expect(m.body).toContain("2026");
    expect(m.body).toContain("https://mm-bags.vercel.app/ar/catalog");
    expect(m.body).toContain("مرة واحدة");
  });

  it("English message works without an expiry", () => {
    const m = couponMessage({ ...base, locale: "en", expiresAt: null });
    expect(m.body).toContain("MM-ABC234");
    expect(m.body).toContain("It works once.");
    expect(m.body).toContain("https://mm-bags.vercel.app/en/catalog");
  });
});

describe("firstOrderCodeText", () => {
  const base = {
    locale: "ar" as const,
    code: "MM-ABC234",
    percentOff: 10,
    expiresAt: "2026-12-27T10:00:00Z",
    siteUrl: "https://mm-bags.vercel.app/",
  };

  it("has the code, the expiry, the phone rule, the checkout button and a link", () => {
    const t = firstOrderCodeText(base);
    expect(t).toContain("MM-ABC234");
    expect(t).toContain("27 ديسمبر 2026");
    expect(t).toContain("برقم الموبايل ده بس");
    expect(t).toContain("استخدم كودك"); // the button's real label (CouponField)
    expect(t).toContain("https://mm-bags.vercel.app/ar/catalog");
  });

  it("goes back to the product they asked from, in their language", () => {
    const t = firstOrderCodeText({ ...base, locale: "en", productSlug: "milano-classic" });
    expect(t).toContain("https://mm-bags.vercel.app/en/products/milano-classic");
    expect(t).toContain("27 December 2026");
    expect(t).not.toMatch(/[\u0600-\u06ff]/);
    expect(firstOrderGreetingText("en")).not.toMatch(/[\u0600-\u06ff]/);
  });

  it("the reminder reads differently but carries the same code", () => {
    const t = firstOrderCodeText({ ...base, reminder: true });
    expect(t).toContain("لسه مستنيك");
    expect(t).toContain("MM-ABC234");
  });

  it("a code the owner made himself doesn't say the customer asked for it", () => {
    const ar = firstOrderCodeText({ ...base, percentOff: 15, asked: false });
    expect(ar).toContain("خاص بيك");
    expect(ar).not.toContain("اللي طلبته");
    expect(ar).toContain("15%");
    const en = firstOrderCodeText({ ...base, locale: "en", asked: false });
    expect(en).toContain("just for you");
    expect(en).not.toContain("you asked for");
  });

  it("the code on its own opens the chat with nothing but the code", () => {
    const url = new URL(customerWhatsappHref("01012345678", "MM-ABC234")!);
    expect(url.searchParams.get("text")).toBe("MM-ABC234");
  });

  it("works without an expiry, and opens a chat with the stored number", () => {
    const t = firstOrderCodeText({ ...base, expiresAt: null });
    expect(t).not.toContain("صالح لحد");
    const url = new URL(customerWhatsappHref("01012345678", t)!);
    expect(url.pathname).toBe("/201012345678");
    expect(url.searchParams.get("text")).toBe(t);
  });
});

describe("gmailComposeUrl", () => {
  it("encodes recipient, subject and body (incl. Arabic and newlines)", () => {
    const url = new URL(gmailComposeUrl("a+b@example.com", "كود خصم", "سطر 1\nMM-ABC234"));
    expect(url.origin + url.pathname).toBe("https://mail.google.com/mail/");
    expect(url.searchParams.get("view")).toBe("cm");
    expect(url.searchParams.get("to")).toBe("a+b@example.com");
    expect(url.searchParams.get("su")).toBe("كود خصم");
    expect(url.searchParams.get("body")).toBe("سطر 1\nMM-ABC234");
  });
});
