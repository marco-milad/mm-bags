import { describe, expect, it } from "vitest";
import { productSchema, VARIANT_PARAM, type ProductSchemaInput } from "../jsonld";

const zones = [
  { governorate_code: "cairo", fee: 155 },
  { governorate_code: "sohag", fee: 135 },
];
const base: ProductSchemaInput = {
  name: "Pink Luggage",
  description: "desc",
  slug: "pink-luggage",
  locale: "en",
  images: ["https://img/0.webp", "https://img/1.webp"],
  basePrice: 2500,
  salePrice: null,
  variants: [],
  shippingZones: zones,
};
type Node = Record<string, unknown>;
const graph = (s: Node) => s["@graph"] as Node[];

describe("productSchema", () => {
  it("keeps a single Product + Offer for a one-variant product", () => {
    const s = productSchema({ ...base, variants: [{ id: "a", price_override: null, stock_qty: 2 }] });
    expect(s["@type"]).toBe("Product");
    expect((s.offers as Node)["@type"]).toBe("Offer");
  });

  describe("with 2+ variants → ProductGroup (no AggregateOffer)", () => {
    const variants = [
      { id: "v-small-pink", sku: "PL-20", color_hex: "#f0a", color_en: "Pink", size_inches: 20, price_override: 1999, stock_qty: 3 },
      { id: "v-large-pink", sku: "PL-28", color_hex: "#f0a", color_en: "Pink", size_inches: 28, price_override: 4200, stock_qty: 0 },
      { id: "v-small-blue", sku: null, color_hex: "#00f", color_en: "Blue", size_inches: 20, price_override: null, stock_qty: 1 },
    ];
    const s = productSchema({ ...base, variants, averageRating: 4.5, reviewCount: 2 });
    const [group, ...nodes] = graph(s);
    const hv = group.hasVariant as Node[];
    const offer = (i: number) => hv[i].offers as Node;

    it("emits a ProductGroup in one @graph, never an AggregateOffer", () => {
      expect(group["@type"]).toBe("ProductGroup");
      expect(JSON.stringify(s)).not.toContain("AggregateOffer");
      expect(group.variesBy).toEqual(["https://schema.org/color", "https://schema.org/size"]);
      expect(group.url).toMatch(/^https?:\/\/[^/]+\/en\/products\/pink-luggage$/);
      expect(group.aggregateRating).toBeTruthy();
    });

    it("gives each variant its own Offer: price, stock, preselecting URL, unique sku", () => {
      expect(hv).toHaveLength(3);
      expect(offer(0)["@type"]).toBe("Offer");
      expect(offer(0).price).toBe("1999.00");
      expect(offer(1).availability).toBe("https://schema.org/OutOfStock");
      expect(offer(2).price).toBe("2500.00"); // no override → base price, same rule as the buy box
      expect(offer(0).url).toBe(`${group.url}?${VARIANT_PARAM}=v-small-pink`);
      expect(new Set(hv.map((v) => v.sku)).size).toBe(3);
      expect(hv[2].sku).toBe("pink-luggage-v-small-");
    });

    it("maps each colour to its gallery image (n-th colour → images[n])", () => {
      expect(hv[0].image).toBe("https://img/0.webp");
      expect(hv[2].image).toBe("https://img/1.webp");
    });

    it("references shipping and returns by @id, and every reference resolves", () => {
      const ids = new Set(nodes.map((n) => n["@id"]));
      for (const v of hv) {
        const o = v.offers as Node;
        for (const r of (o.shippingDetails as Node[]) ?? []) expect(ids.has(r["@id"])).toBe(true);
        expect(ids.has((o.hasMerchantReturnPolicy as Node)["@id"])).toBe(true);
      }
      // 4,200 ≥ free-shipping threshold → only the free node; others → area tiers.
      expect((offer(1).shippingDetails as Node[]).map((r) => r["@id"])).toEqual([`${group.url}#shipping-free`]);
      expect((offer(0).shippingDetails as Node[])).toHaveLength(2);
    });
  });
});
