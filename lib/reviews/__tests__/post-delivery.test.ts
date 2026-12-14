import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const { buildPostDeliveryMessage } = await import("@/lib/reviews/post-delivery");
const { SITE_URL } = await import("@/lib/seo/site");
const { customerWhatsappHref } = await import("@/lib/orders/share");

describe("buildPostDeliveryMessage", () => {
  it("links to the product's reviews on our own site", () => {
    const t = buildPostDeliveryMessage({ locale: "ar", name: "ندى", productSlug: "bs-milano-classic" });
    expect(t).toContain(`${SITE_URL}/ar/products/bs-milano-classic#reviews`);
    expect(t).not.toContain("mmbags.com");
    expect(t).toContain("ندى");
  });

  it("speaks English to English shoppers", () => {
    const t = buildPostDeliveryMessage({ locale: "en", name: "Nada", productSlug: "x" });
    expect(t).toContain("/en/products/x#reviews");
    expect(t).not.toMatch(/[\u0600-\u06ff]/);
  });

  it("opens a WhatsApp chat on the customer's number with the message", () => {
    const t = buildPostDeliveryMessage({ locale: "ar", name: "ندى", productSlug: "x" });
    const url = new URL(customerWhatsappHref("01012345678", t)!);
    expect(url.pathname).toBe("/201012345678");
    expect(url.searchParams.get("text")).toBe(t);
  });
});
