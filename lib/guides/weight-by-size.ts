import {
  AIRLINE_MAX_BAG_KG,
  CHECKED_LINEAR_CM,
  COMMON_ALLOWANCE_KG,
  linearCm,
  sizeSentence,
  type LuggageInches,
} from "@/lib/product/size-specs";
import { AIRLINES } from "./cabin-by-airline";
import { fmtDims } from "./cabin-fit";
import { CHECKED_SOURCES } from "./checked-by-airline";
import { ALL_CM, ALL_KG, SIZES, cmCell, inchCell, kgCell, spec, tripCell } from "./sizes";
import type { Bi, Guide, GuideBlock, GuideSection } from "./types";

const egyptAir = AIRLINES.find((a) => a.name.en === "EgyptAir")!;
const s24 = spec(24);
const s28 = spec(28);
const s30 = spec(30);

/** One section per size: the answer sentence, then what it means on a trip. */
function sizeSection(inches: LuggageInches, title: Bi, note: Bi, extra: GuideBlock[] = []): GuideSection {
  const s = spec(inches);
  return {
    id: `size-${inches}`,
    title,
    blocks: [
      { kind: "p", text: { ar: sizeSentence(s, true), en: sizeSentence(s, false) } },
      { kind: "p", text: note },
      ...extra,
    ],
  };
}

export const weightBySize: Guide = {
  slug: "suitcase-weight-by-size",
  published: "2026-12-14",
  updated: "2026-12-14",
  title: {
    ar: "شنطة السفر مقاس 20 و24 و28 بتشيل كام كيلو؟ الجدول الكامل",
    en: "How many kg does a 20, 24, 26 or 28 inch suitcase hold?",
  },
  description: {
    ar: `شنطة 20 بوصة بتشيل لحد ${spec(20).maxKg} كيلو، و24 لحد ${s24.maxKg}، و28 لحد ${s28.maxKg} كيلو. جدول كل مقاس من 20 لـ 30 بالكيلو والسنتيمتر، ويكفي كام يوم، والوزن المسموح في الطيارة.`,
    en: `A 20-inch suitcase takes up to ${spec(20).maxKg} kg, a 24-inch ${s24.maxKg} kg and a 28-inch ${s28.maxKg} kg. Every size from 20 to 30 inches in kg and cm, the trip it suits, and what airlines let you check in.`,
  },
  summary: {
    ar: `تقريبًا: ${ALL_KG.ar}. ده اللي تقدر تحطه في الشنطة، مش المسموح في الطيارة: تذاكر كتير حدها ${COMMON_ALLOWANCE_KG} كيلو للشنطة، وأقصى وزن للشنطة الواحدة غالبًا ${AIRLINE_MAX_BAG_KG} كيلو شامل وزنها وهي فاضية.`,
    en: `Roughly: ${ALL_KG.en}. That's what you can pack, not what you can fly with: many tickets allow ${COMMON_ALLOWANCE_KG} kg per bag, and the most any single bag can weigh is usually ${AIRLINE_MAX_BAG_KG} kg, including the empty case.`,
  },
  sections: [
    {
      id: "table",
      title: { ar: "مقاسات شنط السفر بالكيلو والسنتيمتر", en: "Suitcase sizes in kilos and centimetres" },
      blocks: [
        {
          kind: "table",
          caption: { ar: "كل مقاس بيشيل كام كيلو وأبعاده كام", en: "Weight and dimensions by suitcase size" },
          head: [
            { ar: "المقاس", en: "Size" },
            { ar: "بيشيل (تقريبًا)", en: "Takes (approx.)" },
            { ar: "الطول × العرض × العمق", en: "Height × width × depth" },
            { ar: "تكفي", en: "Trip length" },
          ],
          rows: SIZES.map((s) => [inchCell(s), kgCell(s), cmCell(s), tripCell(s)]),
          note: {
            ar: "كل الأرقام تقريبية، والأبعاد شاملة العجل. الأوزان تقديرنا لشنط السفر اللي بنبيعها، ومقاس الـ 20 هو شنطة ميلانو عندنا، وباقي الأبعاد من مقاسات منشورة لنفس البوصات، وممكن تفرق حوالي 2 سم من موديل للتاني.",
            en: "All figures are approximate and dimensions include wheels. The weights are our estimate for the suitcases we sell; the 20-inch size is our own Milano case, the other dimensions come from published figures for the same sizes and can differ by about 2 cm between models.",
          },
        },
        {
          kind: "cta",
          href: "/guides/luggage-size-guide",
          label: { ar: "محتار في المقاس؟ اختار حسب رحلتك", en: "Not sure? Choose a size by trip" },
        },
      ],
    },
    sizeSection(
      20,
      { ar: "شنطة 20 بوصة تشيل كام كيلو؟ (شنطة كابينة)", en: "How many kilos does a 20-inch cabin case take?" },
      {
        ar: `لو هتطلع معاك الطيارة، حد الوزن أهم من مساحتها: مصر للطيران مثلًا بتسمح بشنطة كابينة ${fmtDims(egyptAir.limit.dims)} سم ولحد ${egyptAir.kg} كيلو بالشنطة نفسها. ومش كل الشركات بتقبل المقاس ده، فشوف حد شركتك الأول.`,
        en: `If it's flying in the cabin, the weight limit matters more than the space: EgyptAir, for example, allows a ${fmtDims(egyptAir.limit.dims)} cm cabin bag of up to ${egyptAir.kg} kg including the case. Not every airline accepts this size, so check yours first.`,
      },
      [
        {
          kind: "cta",
          href: "/guides/cabin-bag-size-by-airline",
          label: { ar: "مقاس الكابينة لكل شركة طيران", en: "Cabin size by airline" },
        },
      ],
    ),
    sizeSection(
      22,
      { ar: "شنطة 22 بوصة بتشيل كام كيلو؟", en: "How many kilos does a 22-inch suitcase take?" },
      {
        ar: "أطول من حد الكابينة في الشركات اللي راجعناها، فغالبًا هتتشحن. مناسبة لسفرية قصيرة بالعربية أو القطر، أو كشنطة تانية جنب الكبيرة.",
        en: "It's taller than the cabin limit on the airlines we checked, so expect to check it in. Good for a short trip by car or train, or as a second bag next to a big one.",
      },
    ),
    sizeSection(
      24,
      { ar: "شنطة 24 بوصة بتشيل كام كيلو؟", en: "How many kilos does a 24-inch suitcase take?" },
      {
        ar: `أنسب مقاس لتذكرة ${COMMON_ALLOWANCE_KG} كيلو: لو حطيت فيها ${s24.maxKg} كيلو، يفضل ${COMMON_ALLOWANCE_KG - s24.maxKg} كيلو لوزن الشنطة نفسها.`,
        en: `The easiest match for a ${COMMON_ALLOWANCE_KG} kg ticket: pack ${s24.maxKg} kg and there are ${COMMON_ALLOWANCE_KG - s24.maxKg} kg left for the case itself.`,
      },
    ),
    sizeSection(
      26,
      { ar: "شنطة 26 بوصة بتشيل كام كيلو؟", en: "How many kilos does a 26-inch suitcase take?" },
      {
        ar: `لو تذكرتك ${COMMON_ALLOWANCE_KG} كيلو ما تملاهاش للآخر: ${spec(26).maxKg} كيلو حاجات أكتر من المسموح قبل ما تحسب وزن الشنطة. حلوة للهدوم الشتوي والحاجات اللي حجمها كبير ووزنها خفيف.`,
        en: `On a ${COMMON_ALLOWANCE_KG} kg ticket, don't fill it up: ${spec(26).maxKg} kg of things is over the limit before you count the case. It suits winter clothes and other bulky, light items.`,
      },
    ),
    sizeSection(
      28,
      { ar: "شنطة سفر مقاس 28 بتشيل كام كيلو؟", en: "How many kilos does a 28-inch suitcase take?" },
      {
        ar: `أكبر مقاس في الجدول مجموع أبعاده لسه جوه حد الـ ${CHECKED_LINEAR_CM} سم للشنط المشحونة (حوالي ${linearCm(s28)} سم). بس ${s28.maxKg} كيلو حاجات مع وزن الشنطة ممكن يعدّوا ${AIRLINE_MAX_BAG_KG} كيلو، فوزّنها قبل المطار.`,
        en: `It's the largest size in the table that stays within the ${CHECKED_LINEAR_CM} cm total limit for checked bags (about ${linearCm(s28)} cm). But ${s28.maxKg} kg of things plus the case can pass ${AIRLINE_MAX_BAG_KG} kg, so weigh it before the airport.`,
      },
    ),
    sizeSection(
      30,
      { ar: "شنطة 30 بوصة بتشيل كام كيلو؟", en: "How many kilos does a 30-inch suitcase take?" },
      {
        ar: `في الطيارة مش هتستغل الـ ${s30.maxKg} كيلو: أقصى وزن للشنطة الواحدة غالبًا ${AIRLINE_MAX_BAG_KG} كيلو، ومجموع أبعادها حوالي ${linearCm(s30)} سم، أكتر من حد الـ ${CHECKED_LINEAR_CM} سم الشائع، وده ممكن يتحسب عليه رسوم مقاس زيادة. مناسبة أكتر للسفر بالعربية، والنقل، والبطاطين والجواكت.`,
        en: `You can't use all ${s30.maxKg} kg on a plane: a single bag is usually capped at ${AIRLINE_MAX_BAG_KG} kg, and its total size is about ${linearCm(s30)} cm, over the common ${CHECKED_LINEAR_CM} cm limit, which can mean an oversize fee. It's better for car trips, moving house, blankets and coats.`,
      },
      [
        {
          kind: "cta",
          href: "/catalog/milano-series",
          label: { ar: "شوف مجموعة ميلانو بمقاسات 22 و26 و30", en: "See the Milano series in 22, 26 and 30 inch" },
        },
      ],
    ),
    {
      id: "airline-limits",
      title: { ar: "الوزن المسموح في الطيران", en: "What airlines allow" },
      blocks: [
        {
          kind: "list",
          items: [
            {
              ar: `${COMMON_ALLOWANCE_KG} كيلو: حد الشنطة الواحدة في الدرجة الاقتصادية على مصر للطيران، وفي تذاكر شركات كتير.`,
              en: `${COMMON_ALLOWANCE_KG} kg: the economy limit per bag on EgyptAir, and on many other airlines' tickets.`,
            },
            {
              ar: `${AIRLINE_MAX_BAG_KG} كيلو: أقصى وزن لشنطة واحدة على مصر للطيران والعربية للطيران والكويتية. الأتقل من كده ما بيتقبلش كشنطة، حتى لو هتدفع.`,
              en: `${AIRLINE_MAX_BAG_KG} kg: the most one bag can weigh on EgyptAir, Air Arabia and Kuwait Airways. Anything heavier isn't accepted as a bag, even for a fee.`,
            },
            {
              ar: `${CHECKED_LINEAR_CM} سم: حد مجموع الطول والعرض والعمق على نفس الشركات. قيس الشنطة بالعجل والإيد.`,
              en: `${CHECKED_LINEAR_CM} cm: the cap on height + width + depth on the same airlines. Measure the case with its wheels and handle.`,
            },
          ],
        },
        {
          kind: "callout",
          text: {
            ar: "الميزان في المطار بيوزن الشنطة باللي فيها. اطرح وزن الشنطة الفاضية من المسموح، والباقي هو اللي تقدر تاخده. وراجع تذكرتك: الوزن بيختلف حسب نوعها والخط.",
            en: "The airport scale weighs the case and everything in it. Take the empty weight off your allowance and what's left is what you can pack. Check your ticket too: the allowance depends on fare and route.",
          },
        },
        {
          kind: "cta",
          href: "/guides/umrah-gulf-luggage",
          label: { ar: "أوزان الشركات لسفر العمرة والخليج", en: "Airline allowances for Umrah and the Gulf" },
        },
      ],
    },
    {
      id: "difference-24-28",
      title: { ar: "الفرق بين شنطة 24 و28", en: "24 vs 28 inch: the difference" },
      blocks: [
        {
          kind: "p",
          text: {
            ar: `الـ 28 أطول بحوالي ${s28.heightCm - s24.heightCm} سم وبتشيل حوالي ${s28.maxKg - s24.maxKg} كيلو زيادة (${s28.maxKg} بدل ${s24.maxKg}). الـ 24 تكفي ${s24.tripAr} وأسهل تفضل تحت ${COMMON_ALLOWANCE_KG} كيلو، والـ 28 تكفي ${s28.tripAr} ومحتاجة تذكرة وزنها أكبر لو هتملاها.`,
            en: `The 28 is about ${s28.heightCm - s24.heightCm} cm taller and takes around ${s28.maxKg - s24.maxKg} kg more (${s28.maxKg} instead of ${s24.maxKg}). A 24 covers ${s24.tripEn} and is easier to keep under ${COMMON_ALLOWANCE_KG} kg; a 28 covers ${s28.tripEn} but needs a bigger allowance if you fill it.`,
          },
        },
      ],
    },
    {
      id: "weigh-at-home",
      title: { ar: "إزاي توزن الشنطة في البيت", en: "How to weigh a suitcase at home" },
      blocks: [
        {
          kind: "list",
          items: [
            {
              ar: "بميزان شنط: علّقه في إيد الشنطة، ارفعها عن الأرض، واستنى الرقم يثبت.",
              en: "With a luggage scale: hook it on the handle, lift the case off the floor and wait for the number to settle.",
            },
            {
              ar: "بميزان الحمام: اوزن نفسك لوحدك، وبعدين وانت شايل الشنطة. الفرق هو وزنها. يعني لو 70 لوحدك و92 بالشنطة، تبقى 22 كيلو.",
              en: "With a bathroom scale: weigh yourself, then weigh yourself holding the case. The difference is its weight: 70 alone and 92 with it means 22 kg.",
            },
            {
              ar: "اوزن الشنطة فاضية مرة واكتب الرقم، هتعرف بعدها على طول فاضلك كام.",
              en: "Weigh it empty once and note the number, so you always know how much you have left to pack.",
            },
            {
              ar: "سيب كيلو فرق عن المسموح، لأن ميزان البيت مش هيطلع زي ميزان المطار بالظبط.",
              en: "Leave a kilo of margin: a home scale won't match the airport's exactly.",
            },
          ],
        },
      ],
    },
  ],
  faq: [
    {
      q: { ar: "مقاسات شنط السفر بالكيلو إيه؟", en: "What are suitcase sizes in kilos?" },
      a: {
        ar: `تقريبًا: ${ALL_KG.ar}. ده وزن الحاجات اللي جوه، من غير وزن الشنطة.`,
        en: `Roughly, ${ALL_KG.en}. That's the weight of what's inside, without the case.`,
      },
    },
    {
      q: { ar: "مقاسات شنط السفر بالسنتيمتر إيه؟", en: "What are suitcase sizes in centimetres?" },
      a: {
        ar: `الطول × العرض × العمق بالعجل، تقريبًا: ${ALL_CM.ar}.`,
        en: `Height × width × depth with wheels, approximately: ${ALL_CM.en}.`,
      },
    },
    {
      q: { ar: `أنهي مقاس شنطة لتذكرة ${COMMON_ALLOWANCE_KG} كيلو؟`, en: `Which suitcase size for a ${COMMON_ALLOWANCE_KG} kg ticket?` },
      a: {
        ar: `24 بوصة. بتشيل لحد ${s24.maxKg} كيلو حاجات تقريبًا، ويفضل مكان لوزن الشنطة نفسها. الـ 26 تنفع لو حاجتك حجمها كبير وخفيفة.`,
        en: `24 inches. It takes up to about ${s24.maxKg} kg of things, leaving room for the weight of the case. A 26 works if what you pack is bulky but light.`,
      },
    },
    {
      q: { ar: "شنطة 30 بوصة مسموح بيها في الطيارة؟", en: "Can I take a 30-inch suitcase on a plane?" },
      a: {
        ar: `بتتشحن، بس راجع شركتك الأول: مجموع أبعادها حوالي ${linearCm(s30)} سم والحد الشائع ${CHECKED_LINEAR_CM} سم، فممكن تدفع رسوم مقاس زيادة. ووزنها بالحاجات لازم ما يعديش ${AIRLINE_MAX_BAG_KG} كيلو.`,
        en: `It goes in the hold, but check your airline first: its total size is about ${linearCm(s30)} cm and the common limit is ${CHECKED_LINEAR_CM} cm, so there may be an oversize fee. Packed, it must not weigh more than ${AIRLINE_MAX_BAG_KG} kg.`,
      },
    },
    {
      q: { ar: "وزن الشنطة الفاضية بيتحسب في المطار؟", en: "Does the empty suitcase count towards my allowance?" },
      a: {
        ar: "أيوه. المطار بيوزن الشنطة كلها، فاطرح وزنها وهي فاضية من المسموح في تذكرتك.",
        en: "Yes. The airport weighs the whole case, so take its empty weight off the allowance on your ticket.",
      },
    },
  ],
  sources: [
    ...CHECKED_SOURCES,
    { label: "EgyptAir — Carry-on baggage", url: egyptAir.url },
    { label: "IATA — Passenger baggage rules", url: "https://www.iata.org/en/programs/ops-infra/baggage/passenger-baggage-rules/" },
  ],
  related: [
    { href: "/guides/luggage-size-guide", label: { ar: "دليل مقاسات شنط السفر", en: "Suitcase size guide" } },
    { href: "/guides/umrah-gulf-luggage", label: { ar: "شنطة العمرة والسفر للخليج", en: "Luggage for Umrah and the Gulf" } },
    { href: "/guides/luggage-prices-egypt", label: { ar: "أسعار شنط السفر في مصر", en: "Suitcase prices in Egypt" } },
    { href: "/catalog/travel-bags", label: { ar: "كل شنط السفر", en: "All travel bags" } },
  ],
};
