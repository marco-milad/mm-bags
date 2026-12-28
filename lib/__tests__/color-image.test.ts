import { describe, it, expect } from "vitest";
import { colorImageIndex, colorOrder, variantImage } from "@/lib/catalog-shared";

// Colour n owns photo n. On 2026-12-28 Milano 309 showed a navy set for
// «أسود» because its photos and colours were in different orders; these pin
// the rule the PDP, quick view, cart and admin map all share.
describe("colour ↔ photo", () => {
  const v = (color_hex: string | null) => ({ color_hex });
  const variants = [v("#000"), v("#000"), v("#00f"), v(null), v("#f00"), v("#00f")];
  const images = ["black.webp", "blue.webp", "red.webp", "extra.webp"];

  it("orders colours by first appearance and skips variants without one", () => {
    expect(colorOrder(variants)).toEqual(["#000", "#00f", "#f00"]);
  });

  it("gives each colour the photo at its own position", () => {
    expect(colorImageIndex(variants, images.length, "#000")).toBe(0);
    expect(colorImageIndex(variants, images.length, "#00f")).toBe(1);
    expect(colorImageIndex(variants, images.length, "#f00")).toBe(2);
  });

  it("returns -1 for a colour with no photo of its own, or no colour", () => {
    expect(colorImageIndex(variants, 2, "#f00")).toBe(-1);
    expect(colorImageIndex(variants, images.length, "#abc")).toBe(-1);
    expect(colorImageIndex(variants, images.length, null)).toBe(-1);
  });

  it("puts the picked colour's photo on the cart line, else the cover", () => {
    expect(variantImage(images, variants, v("#f00"))).toBe("red.webp");
    expect(variantImage(images.slice(0, 2), variants, v("#f00"))).toBe("black.webp");
    expect(variantImage(images, variants, null)).toBe("black.webp");
    expect(variantImage([], variants, v("#000"))).toBeNull();
    expect(variantImage(null, variants, v("#000"))).toBeNull();
  });
});
