import { describe, expect, it } from "vitest";
import { recommendSize } from "../recommend";

describe("recommendSize", () => {
  it("quotes cm and kilos, and the closest 22/26/30 size", () => {
    const r = recommendSize("4-7days", "weekend", "light");
    expect(r.size).toBe('24"');
    expect(r.facts_ar).toContain("65 × 41 × 28 سم");
    expect(r.facts_ar).toContain("لحد 20 كيلو تقريبًا");
    expect(r.facts_ar).toContain("26 بوصة");
    expect(r.alt).toEqual({ inches: 26, filter: "?size=26" });
  });

  it("warns where the closest size changes things at the airport", () => {
    expect(recommendSize("1-3days", "business", "light").facts_en).toContain("over cabin limits");
    expect(recommendSize("4-7days", "weekend", "heavy").facts_en).toContain("158 cm");
  });

  it("describes both set families", () => {
    const r = recommendSize("1-2weeks", "family", "heavy");
    expect(r.facts_ar).toContain("20 + 24 + 28 بوصة (بتشيل لحد 10 و20 و30 كيلو");
    expect(r.facts_ar).toContain("22 + 26 + 30 بوصة");
    expect(r.alt).toBeNull();
  });
});
