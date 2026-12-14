import type { Bi } from "./types";

/**
 * Economy checked-bag allowances, read on each airline's own page on
 * `CHECKED_ON`. Same rule as cabin-by-airline.ts: an airline whose official
 * page we couldn't open is left out (Saudia, flynas and Air Cairo refuse
 * automated reads), never filled in from a third-party site.
 */
export const CHECKED_ON = "2026-12-13";

export type CheckedAirline = {
  name: Bi;
  /** What an economy ticket includes. */
  allowance: Bi;
  /** One bag heavier than this is refused, paid for or not. */
  maxBagKg: number;
  /** Height + width + depth of one bag. */
  maxLinearCm: number;
  sources: ReadonlyArray<{ label: string; url: string }>;
};

export const CHECKED_AIRLINES: ReadonlyArray<CheckedAirline> = [
  {
    name: { ar: "مصر للطيران", en: "EgyptAir" },
    allowance: {
      ar: "23 كيلو للشنطة، وعدد الشنط حسب التذكرة (Economy Flex: شنطتين على الخطوط الدولية)",
      en: "23 kg per bag; the number of bags depends on the fare (Economy Flex: two on international routes)",
    },
    maxBagKg: 32,
    maxLinearCm: 158,
    sources: [
      { label: "EgyptAir — Baggage allowance", url: "https://www.egyptair.com/en/fly/baggage/pages/baggage-allowance.aspx" },
      { label: "EgyptAir — Economy Flex", url: "https://www.egyptair.com/en/Pages/EconomyFlex.aspx" },
    ],
  },
  {
    name: { ar: "العربية للطيران", en: "Air Arabia" },
    allowance: {
      ar: "بتختار 20 أو 30 أو 40 كيلو وقت الحجز: الـ 20 شنطة واحدة، والـ 30 والـ 40 ينفعوا على شنطتين",
      en: "You book 20, 30 or 40 kg: 20 kg is one bag, 30 and 40 kg can be split over two",
    },
    maxBagKg: 32,
    maxLinearCm: 158,
    sources: [
      {
        label: "Air Arabia — Checked baggage",
        url: "https://www.airarabia.com/en/help/baggage-enquiries/checked-baggage_baggage-enquiries",
      },
    ],
  },
  {
    name: { ar: "الخطوط الكويتية", en: "Kuwait Airways" },
    allowance: {
      ar: "شنطتين، كل واحدة 23 كيلو. تذكرة Economy Saver: شنطة واحدة 32 كيلو. تذكرة Zero Bag: من غير شنطة مشحونة",
      en: "Two bags of 23 kg each. Economy Saver: one bag of 32 kg. Zero Bag fare: no checked bag",
    },
    maxBagKg: 32,
    maxLinearCm: 158,
    sources: [{ label: "Kuwait Airways — Free baggage", url: "https://kuwaitairways.com/en/is/free-baggage" }],
  },
];

export const CHECKED_SOURCES = CHECKED_AIRLINES.flatMap((a) => a.sources);
