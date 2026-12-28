import { describe, expect, it } from "vitest";
import { sizeSpec } from "@/lib/product/size-specs";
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
      { id: "v-large-pink", sku: "PL-28", color_hex: "#f0a", color_en: "Pink", size_inches: 28, price_override: 5200, stock_qty: 0 },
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
      // 5,200 ≥ free-shipping threshold (5,000) → the two free nodes (same day
      // in Cairo/Giza, 1–2 days elsewhere); under it the price is agreed on
      // the call (2026-12-28), so no shipping is claimed.
      expect((offer(1).shippingDetails as Node[]).map((r) => r["@id"])).toEqual([
        `${group.url}#shipping-free-same-day`,
        `${group.url}#shipping-free`,
      ]);
      expect(offer(0).shippingDetails).toBeUndefined();
    });

    it("claims no weight or dimensions unless the page lists the sizes", () => {
      expect(JSON.stringify(s)).not.toContain("additionalProperty");
    });
  });

  describe("sets told apart by their label (the Milano shape)", () => {
    const variants = [
      { id: "set5-navy", color_hex: "#00f", color_ar: "كحلي", color_en: "Navy", size_inches: null, size_label_ar: "طقم ٥ قطع", is_set: true, price_override: 4299, stock_qty: 1 },
      { id: "set3-navy", color_hex: "#00f", color_ar: "كحلي", color_en: "Navy", size_inches: null, size_label_ar: "طقم ٣ قطع", is_set: true, price_override: 3299, stock_qty: 1 },
      { id: "case26-navy", color_hex: "#00f", color_ar: "كحلي", color_en: "Navy", size_inches: 26, size_label_ar: "الشنطة الوسط ٢٦", is_set: false, price_override: 1349, stock_qty: 1 },
    ];
    const luggageSizes = [22, 26, 30].map((i) => sizeSpec(i)!);
    const variantsIn = (locale: "ar" | "en", list: ProductSchemaInput["variants"] = variants) => {
      const [group] = graph(productSchema({ ...base, name: "Milano 309", locale, variants: list, luggageSizes }));
      return { group, hv: group.hasVariant as Node[] };
    };

    it("uses the set's label as size and in the variant name, once", () => {
      const en = variantsIn("en").hv;
      expect(en[0].size).toBe("5-piece set");
      expect(en[0].name).toBe("Milano 309 — Navy · 5-piece set");
      expect(en[1].name).toBe("Milano 309 — Navy · 3-piece set");
      const ar = variantsIn("ar").hv;
      expect(ar[1].size).toBe("طقم ٣ قطع");
      expect(ar[1].name).toBe("Milano 309 — كحلي · طقم ٣ قطع");
    });

    it("still says \"set\" for a set without a label", () => {
      const list = [
        { ...variants[0], size_label_ar: null },
        { ...variants[0], id: "x", color_hex: "#f0a", color_en: "Pink", size_label_ar: null },
      ];
      expect(variantsIn("en", list).hv[0].name).toBe("Milano 309 — Navy · set");
    });

    it("varies by size when only the labels differ", () => {
      expect(variantsIn("en", variants.slice(0, 2)).group.variesBy).toEqual(["https://schema.org/size"]);
    });

    it("gives single cases their approximate weight and dimensions, and sets none", () => {
      const { hv } = variantsIn("en");
      expect(hv[0].additionalProperty).toBeUndefined();
      expect(hv[1].additionalProperty).toBeUndefined();
      const props = hv[2].additionalProperty as Node[];
      expect(props.map((x) => x["@type"])).toEqual(["PropertyValue", "PropertyValue"]);
      expect(props[0]).toMatchObject({ value: 25, unitCode: "KGM" });
      expect(props[1]).toMatchObject({ value: "69 × 43 × 29", unitCode: "CMT" });
      expect(props.every((x) => /approximate/.test(x.name as string))).toBe(true);
    });
  });
});
