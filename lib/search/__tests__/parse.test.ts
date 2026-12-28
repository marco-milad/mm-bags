import { describe, expect, it } from "vitest";
import { nearestSize, parseSearchQuery, relevanceScore, tokenAndClause } from "@/lib/search/parse";
import { buildSearchBlob, searchBlobExtras } from "@/lib/analytics/text";

describe("parseSearchQuery: the zero-result queries from analytics (2026-12-28)", () => {
  it("model + size + unit: «ميلانو 308 26 بوصه»", () => {
    expect(parseSearchQuery("ميلانو 308 26 بوصه")).toEqual({
      text: "ميلانو 308", tokens: ["ميلانو", "308"], words: ["ميلانو", "308"], sizeInches: 26,
    });
  });

  it("filler words drop out of the word match: «شنطه سفر ميلانو 308 26 بوصه»", () => {
    const p = parseSearchQuery("شنطه سفر ميلانو 308 26 بوصه");
    expect(p.sizeInches).toBe(26);
    expect(p.tokens).toEqual(["ميلانو", "308"]);
    expect(p.text).toBe("شنطه سفر ميلانو 308");
  });

  it("English units, typos included: «30 inche», «32 inch», '26\"'", () => {
    expect(parseSearchQuery("30 inche")).toMatchObject({ text: "", sizeInches: 30 });
    expect(parseSearchQuery("32 inch")).toMatchObject({ text: "", sizeInches: 32 });
    expect(parseSearchQuery('milano 26"')).toMatchObject({ tokens: ["milano"], sizeInches: 26 });
  });

  it("Arabic-Indic digits and ة/ه: «ميلانو ٣٠٨ مقاس ٢٤ بوصة»", () => {
    expect(parseSearchQuery("ميلانو ٣٠٨ مقاس ٢٤ بوصة")).toMatchObject({ tokens: ["ميلانو", "308"], sizeInches: 24 });
  });

  it("no space between number and unit: «26بوصه»", () => {
    expect(parseSearchQuery("26بوصه").sizeInches).toBe(26);
  });

  it("a bare size alone, or next to a model", () => {
    expect(parseSearchQuery("32")).toMatchObject({ text: "", tokens: [], sizeInches: 32 });
    expect(parseSearchQuery("ميلانو 189 28")).toMatchObject({ tokens: ["ميلانو", "189"], sizeInches: 28 });
  });

  it("model numbers are never read as sizes", () => {
    for (const q of ["ميلانو 308", "bs 050", "bs-001", "189"]) expect(parseSearchQuery(q).sizeInches).toBeNull();
  });

  it("numbers outside 16–34 stay words", () => {
    expect(parseSearchQuery("bs 50")).toMatchObject({ tokens: ["bs", "50"], sizeInches: null });
    expect(parseSearchQuery("طقم 3 قطع")).toMatchObject({ tokens: [], sizeInches: null });
  });

  it("an English multi-word query keeps its meaningful words", () => {
    expect(parseSearchQuery("3-piece luggage set silver")).toMatchObject({ tokens: ["silver"], sizeInches: null });
  });

  it("a plain query is untouched", () => {
    expect(parseSearchQuery("سامسونايت")).toEqual({
      text: "سامسونايت", tokens: ["سامسونايت"], words: ["سامسونايت"], sizeInches: null,
    });
  });
});

describe("tokenAndClause", () => {
  it("every remaining word must appear, in any order", () => {
    expect(tokenAndClause(parseSearchQuery("شنطه سفر ميلانو 308"))).toBe(
      "and(search_blob.ilike.*ميلانو*,search_blob.ilike.*308*)",
    );
  });
  it("adds nothing when the one word is the whole phrase", () => {
    expect(tokenAndClause(parseSearchQuery("سامسونايت"))).toBeNull();
  });
  it("adds nothing for a size-only query", () => {
    expect(tokenAndClause(parseSearchQuery("30 inch"))).toBeNull();
  });
  it("filler-only queries match word by word (the blob carries «شنط السفر»)", () => {
    expect(tokenAndClause(parseSearchQuery("شنط سفر"))).toBe(
      "and(search_blob.ilike.*شنط*,search_blob.ilike.*سفر*)",
    );
  });
});

describe("relevanceScore", () => {
  it("beige luggage outranks a beige school bag for «شنطة سفر بيج»", () => {
    const p = parseSearchQuery("شنطة سفر بيج");
    const luggage = "طقم شنط سفر بيج travel bags شنط السفر بيج beige";
    const schoolBag = "شنطه مدرسه بنات بيج beige";
    expect(relevanceScore(p, luggage)).toBeGreaterThan(relevanceScore(p, schoolBag));
  });
  it("is 0 without a blob", () => {
    expect(relevanceScore(parseSearchQuery("ميلانو"), null)).toBe(0);
  });
});

describe("nearestSize", () => {
  it("picks the closest, larger on a tie", () => {
    expect(nearestSize(32, [20, 24, 28, 30])).toBe(30);
    expect(nearestSize(25, [24, 26])).toBe(26);
    expect(nearestSize(26, [])).toBeNull();
  });
});

describe("searchBlobExtras + buildSearchBlob", () => {
  it("carries category, material, colours and size labels, deduped", () => {
    const extras = searchBlobExtras({
      collection: { name_ar: "تشكيلة Milano", name_en: "Milano Series" },
      parent: { name_ar: "شنط السفر", name_en: "Travel Bags" },
      material: ["PP Silicone", "PP سيليكون (بولي بروبيلين)", null],
      variants: [
        { color_ar: "بيج", color_en: "Beige", size_label_ar: "الشنطة الوسط ٢٦" },
        { color_ar: "بيج", color_en: "beige", size_label_ar: "طقم ٣ قطع" },
      ],
    });
    expect(extras).toEqual([
      "تشكيلة Milano", "Milano Series", "شنط السفر", "Travel Bags",
      "PP Silicone", "PP سيليكون (بولي بروبيلين)", "بيج", "Beige", "الشنطة الوسط ٢٦", "طقم ٣ قطع",
    ]);
    const blob = buildSearchBlob({ name_ar: "ميلانو ٣٠٨", slug: "bs-milano-308", extra_words: extras });
    // The words shoppers type are now in the text the search matches.
    for (const w of ["ميلانو", "308", "شنط", "سفر", "سيليكون", "بيج", "beige", "الوسط"]) expect(blob).toContain(w);
  });
});
