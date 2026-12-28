import { describe, expect, it } from "vitest";
import { GUIDES, formatGuideDate, getGuide } from "@/lib/guides";
import { AIRLINES } from "@/lib/guides/cabin-by-airline";
import { fitsCabin } from "@/lib/guides/cabin-fit";
import { CHECKED_AIRLINES, CHECKED_ON } from "@/lib/guides/checked-by-airline";
import { ALL_CM, ALL_KG, SIZES, spec } from "@/lib/guides/sizes";
import type { Bi, Cell } from "@/lib/guides/types";
import {
  AIRLINE_MAX_BAG_KG,
  CHECKED_LINEAR_CM,
  COMMON_ALLOWANCE_KG,
  LUGGAGE_INCHES,
  dimsText,
} from "@/lib/product/size-specs";
import { FREE_SHIPPING_THRESHOLD } from "@/lib/checkout/schema";
import { FAQ_ITEMS } from "@/lib/faq-data";

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const filled = (b: Bi) => b.ar.trim().length > 0 && b.en.trim().length > 0;
const cellFilled = (c: Cell) => (typeof c === "string" ? c.trim().length > 0 : filled(c));

describe("buying guides data", () => {
  it("has unique slugs that resolve", () => {
    const slugs = GUIDES.map((g) => g.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    for (const s of slugs) expect(getGuide(s)?.slug).toBe(s);
    expect(getGuide("nope")).toBeUndefined();
  });

  for (const g of GUIDES) {
    describe(g.slug, () => {
      it("has valid dates (updated not before published)", () => {
        expect(g.published).toMatch(ISO);
        expect(g.updated).toMatch(ISO);
        expect(g.updated >= g.published).toBe(true);
      });

      it("has both languages everywhere", () => {
        for (const b of [g.title, g.description, g.summary]) expect(filled(b)).toBe(true);
        for (const s of g.sections) {
          expect(filled(s.title)).toBe(true);
          for (const b of s.blocks) {
            if (b.kind === "p" || b.kind === "callout") expect(filled(b.text)).toBe(true);
            if (b.kind === "list") b.items.forEach((it) => expect(filled(it)).toBe(true));
            if (b.kind === "cta") expect(filled(b.label)).toBe(true);
          }
        }
        expect(g.faq.length).toBeGreaterThan(0);
        for (const f of g.faq) expect(filled(f.q) && filled(f.a)).toBe(true);
      });

      it("has rectangular tables with no empty cells", () => {
        for (const s of g.sections)
          for (const b of s.blocks) {
            if (b.kind !== "table") continue;
            for (const row of b.rows) {
              expect(row.length).toBe(b.head.length);
              row.forEach((c) => expect(cellFilled(c)).toBe(true));
            }
          }
      });

      it("links only to guides that exist or to real store routes", () => {
        const hrefs = [
          ...(g.related ?? []).map((r) => r.href),
          ...g.sections.flatMap((s) => s.blocks.flatMap((b) => (b.kind === "cta" ? [b.href] : []))),
        ];
        for (const h of hrefs) {
          expect(h.startsWith("/")).toBe(true);
          expect(h).not.toMatch(/^\/(ar|en)\//); // the renderer adds the locale
          const m = h.match(/^\/guides\/([^/?#]+)/);
          if (m) expect(getGuide(m[1]), h).toBeDefined();
        }
      });

      it("cites https sources", () => {
        for (const src of g.sources ?? []) expect(src.url).toMatch(/^https:\/\//);
      });

      it("has unique section ids", () => {
        const ids = g.sections.map((s) => s.id);
        expect(new Set(ids).size).toBe(ids.length);
        expect(ids).not.toContain("faq");
      });
    });
  }
});

/** Everything a guide prints, in one locale. */
function guideText(slug: string, l: "ar" | "en"): string {
  const g = getGuide(slug)!;
  const cell = (c: Cell) => (typeof c === "string" ? c : c[l]);
  return [
    g.title[l],
    g.description[l],
    g.summary[l],
    ...g.sections.flatMap((s) => [
      s.title[l],
      ...s.blocks.flatMap((b) => {
        if (b.kind === "p" || b.kind === "callout") return [b.text[l]];
        if (b.kind === "list") return b.items.map((i) => i[l]);
        if (b.kind === "cta") return [b.label[l]];
        if (b.kind === "table") return [...b.head, ...b.rows.flat()].map(cell).concat(b.note?.[l] ?? []);
        return [];
      }),
    ]),
    ...g.faq.flatMap((f) => [f.q[l], f.a[l]]),
  ].join("\n");
}
// fmtDims uses no-break spaces, dimsText plain ones.
const plain = (s: string) => s.replace(/\u00a0/g, " ");

describe("guide set", () => {
  it("has no two guides with the same title, description or summary", () => {
    for (const key of ["title", "description", "summary"] as const)
      for (const l of ["ar", "en"] as const)
        expect(new Set(GUIDES.map((g) => g[key][l])).size).toBe(GUIDES.length);
  });

  it("every guide is linked from at least one other guide", () => {
    for (const g of GUIDES) {
      const linked = GUIDES.some(
        (o) =>
          o !== g &&
          [
            ...(o.related ?? []).map((r) => r.href),
            ...o.sections.flatMap((s) => s.blocks.flatMap((b) => (b.kind === "cta" ? [b.href] : []))),
          ].includes(`/guides/${g.slug}`),
      );
      expect(linked, g.slug).toBe(true);
    }
  });
});

describe("weight by size", () => {
  it("answers every size in kilos and centimetres, from the size table", () => {
    for (const l of ["ar", "en"] as const) {
      const text = plain(guideText("suitcase-weight-by-size", l));
      for (const s of SIZES) {
        expect(text).toContain(dimsText(s));
        expect(text).toContain(l === "ar" ? `لحد ${s.maxKg} كيلو` : `up to about ${s.maxKg} kg`);
      }
    }
    const ids = getGuide("suitcase-weight-by-size")!.sections.map((s) => s.id);
    for (const i of LUGGAGE_INCHES) expect(ids).toContain(`size-${i}`);
  });

  it("the one-sentence lists name every size", () => {
    for (const s of SIZES) {
      expect(plain(ALL_CM.ar)).toContain(`${s.inches} بوصة ${dimsText(s)} سم`);
      expect(ALL_KG.ar).toContain(`${s.inches}`);
      expect(ALL_KG.en).toContain(`${s.maxKg} kg`);
    }
  });

  it("what the copy says about each size holds", () => {
    const dims = (i: (typeof LUGGAGE_INCHES)[number]) => {
      const s = spec(i);
      return [s.heightCm, s.widthCm, s.depthCm] as const;
    };
    // "taller than the cabin limit on the airlines we checked"
    for (const a of AIRLINES) expect(fitsCabin(dims(22), a.limit), a.name.en).toBe(false);
    // the 20" fits EgyptAir's cabin, the example used throughout
    expect(fitsCabin(dims(20), AIRLINES.find((a) => a.name.en === "EgyptAir")!.limit)).toBe(true);
    // "24 for a 23 kg ticket", "don't fill a 26"
    expect(spec(24).maxKg).toBeLessThan(COMMON_ALLOWANCE_KG);
    expect(spec(26).maxKg).toBeGreaterThan(COMMON_ALLOWANCE_KG);
  });
});

describe("checked-bag airlines", () => {
  it("has a dated, sourced row that matches the limits the copy states", () => {
    expect(CHECKED_ON).toMatch(ISO);
    for (const a of CHECKED_AIRLINES) {
      expect(filled(a.name) && filled(a.allowance)).toBe(true);
      expect(a.maxBagKg).toBe(AIRLINE_MAX_BAG_KG);
      expect(a.maxLinearCm).toBe(CHECKED_LINEAR_CM);
      expect(a.sources.length).toBeGreaterThan(0);
      const cited = getGuide("umrah-gulf-luggage")!.sources!.map((s) => s.url);
      for (const s of a.sources) expect(cited).toContain(s.url);
    }
  });
});

describe("price guide", () => {
  it("shows live prices and writes no price of its own", () => {
    const g = getGuide("luggage-prices-egypt")!;
    expect(g.sections.flatMap((s) => s.blocks).some((b) => b.kind === "livePrices")).toBe(true);
    const threshold = FREE_SHIPPING_THRESHOLD.toLocaleString("en-US");
    for (const l of ["ar", "en"] as const) {
      const text = guideText("luggage-prices-egypt", l).replaceAll(threshold, "");
      expect(text).not.toMatch(/\d[\d,]*\s*(ج\.?م|جنيه|EGP|LE)|(EGP|LE)\s*\d/);
    }
  });

  it("is the only guide with live prices (its route is the dynamic one)", () => {
    const live = GUIDES.filter((g) => g.sections.some((s) => s.blocks.some((b) => b.kind === "livePrices")));
    expect(live.map((g) => g.slug)).toEqual(["luggage-prices-egypt"]);
  });
});

describe("FAQ answers", () => {
  const find = (q: string) => FAQ_ITEMS.find((i) => i.qAr === q)!;

  it("has no duplicate questions and both languages filled", () => {
    expect(new Set(FAQ_ITEMS.map((i) => i.qAr)).size).toBe(FAQ_ITEMS.length);
    for (const i of FAQ_ITEMS) expect(filled({ ar: i.aAr, en: i.aEn })).toBe(true);
  });

  it("states the owner's kilos and the airline caveat", () => {
    const a = find("كل مقاس شنطة بيشيل كام كيلو؟");
    for (const part of ["22 لحد 12", "26 لحد 25", "30 لحد 35", "32 كيلو", "23 كيلو"]) expect(a.aAr).toContain(part);
  });

  it("states the fast area and the general delivery time (owner, 2026-12-28)", () => {
    const a = find("كام يوم التوصيل؟");
    for (const part of ["القاهرة والجيزة", "في نفس اليوم", "مركز توزيع في القاهرة", "يوم أو اتنين"]) expect(a.aAr).toContain(part);
  });

  it("says shipping is agreed on the call, with no collection fee", () => {
    const a = find("الشحن بكام؟");
    for (const part of ["بنتفق عليه معاك", "مفيش رسوم تحصيل"]) expect(a.aAr).toContain(part);
    expect(find("الدفع عند الاستلام بكام رسوم إضافية؟").aAr).toContain("مفيش أي رسوم تحصيل");
  });
});

describe("formatGuideDate", () => {
  it("formats without a timezone shift", () => {
    expect(formatGuideDate("2026-10-14", "en")).toBe("14 October 2026");
    expect(formatGuideDate("2026-10-14", "ar")).toContain("2026");
    expect(formatGuideDate("2026-10-14", "ar")).toContain("14");
  });
});
