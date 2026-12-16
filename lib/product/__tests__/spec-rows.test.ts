import { describe, expect, it } from "vitest";
import { buildSpecRows } from "@/components/product/ProductSpecs";
import type { LuggageFacts } from "../luggage";
import { sizeSpec } from "../size-specs";

type Specs = Parameters<typeof buildSpecRows>[0];
const bag: Specs = {
  dimensions: '20" cabin: 55cm × 38cm × 22cm',
  weight_kg: 3,
  laptop_inches: null,
  material_type: "Polycarbonate",
  wheel_type: null,
  lock_type: null,
  capacity_liters: null,
  is_water_resistant: false,
  is_expandable: false,
};
const facts = (kind: LuggageFacts["kind"], inches: number[]): LuggageFacts => ({
  kind,
  sizes: inches.map((i) => sizeSpec(i)!),
  setPieces: [],
  extras: null,
});
const row = (p: Specs, key: string, luggage: LuggageFacts | null = null) =>
  buildSpecRows(p, "ar", luggage).find((r) => r.key === key);

describe("buildSpecRows", () => {
  // Owner, 2026-12-17: the material leads, and says PP silicone or ABS.
  it("leads with the material: the full wording, the short name for chips", () => {
    const pp = { ...bag, material_type: "PP Silicone", material_ar: "PP سيليكون (بولي بروبيلين)" };
    const rows = buildSpecRows(pp, "ar");
    expect(rows[0]).toMatchObject({ key: "material", label: "الخامة", value: "PP سيليكون (بولي بروبيلين)", short: "PP سيليكون" });
    expect(buildSpecRows(pp, "en")[0]).toMatchObject({ label: "Material", short: "PP Silicone" });
  });

  it("falls back to the short name, or to the prose alone", () => {
    expect(row({ ...bag, material_type: "ABS" }, "material")).toMatchObject({ value: "ABS فايبر", short: "ABS فايبر" });
    expect(row({ ...bag, material_type: null, material_ar: "جلد طبيعي" }, "material")).toMatchObject({
      value: "جلد طبيعي",
      short: undefined,
    });
    expect(row({ ...bag, material_type: null }, "material")).toBeUndefined();
  });

  it("replaces the cabin text on a model without a 20-inch, and only there", () => {
    const fixed = row(bag, "dimensions", facts("mixed", [22, 26, 30]))?.value;
    expect(fixed).toContain('22": 59 × 36 × 23');
    expect(fixed).toContain('30": 80 × 50 × 33');
    expect(fixed).toContain("تقريبًا");
    expect(fixed).not.toContain("cabin");
    expect(row(bag, "dimensions", facts("set", [20, 24, 28]))?.value).toBe(bag.dimensions);
    expect(row({ ...bag, dimensions: '22" / 26" / 30"' }, "dimensions", facts("set", [22, 26, 30]))?.value).toBe(
      '22" / 26" / 30"',
    );
  });

  it("calls the weight the empty case's own only for single suitcases", () => {
    expect(row(bag, "weight", facts("single", [22]))?.label).toBe("وزن الشنطة فاضية");
    expect(row(bag, "weight", facts("set", [20]))?.label).toBe("الوزن");
    expect(row(bag, "weight")?.label).toBe("الوزن");
  });
});
