import {
  AIRLINE_MAX_BAG_KG,
  COMMON_ALLOWANCE_KG,
  dimsText,
  type LuggageInches,
} from "@/lib/product/size-specs";
import { inchCell, kgCell, spec, tripCell } from "./sizes";
import type { Bi, Guide } from "./types";

const s20 = spec(20);
const s24 = spec(24);
const s28 = spec(28);
const CHECKED_BAG: Bi = { ar: "بتتشحن", en: "Checked" };

/**
 * Typical ranges, not promises: heights and litres compiled from the size
 * guides of Delsey, Samsonite (UK + Australia) and American Tourister UK (see
 * `sources`), checked 2026-10-14. Each brand measures a little differently,
 * so every figure is a range. Kilos and trip length come from size-specs.ts.
 */
const RANGES: ReadonlyArray<{ inches: LuggageInches; height: Bi; capacity: Bi; place: Bi }> = [
  {
    inches: 20,
    height: { ar: "55–56 سم", en: "55–56 cm" },
    capacity: { ar: "30–45 لتر", en: "30–45 L" },
    place: { ar: "كابينة (حسب الشركة)", en: "Cabin (airline-dependent)" },
  },
  {
    inches: 22,
    height: { ar: "حوالي 56 سم أو أكتر", en: "About 56 cm or more" },
    capacity: { ar: "40–45 لتر", en: "40–45 L" },
    place: { ar: "غالبًا أكبر من حد الكابينة، فبتتشحن", en: "Usually over cabin limits, so checked" },
  },
  {
    inches: 24,
    height: { ar: "61–70 سم", en: "61–70 cm" },
    capacity: { ar: "60–80 لتر", en: "60–80 L" },
    place: CHECKED_BAG,
  },
  {
    inches: 26,
    height: { ar: "66–72 سم", en: "66–72 cm" },
    capacity: { ar: "60–80 لتر", en: "60–80 L" },
    place: CHECKED_BAG,
  },
  {
    inches: 28,
    height: { ar: "71–79 سم", en: "71–79 cm" },
    capacity: { ar: "75–110 لتر", en: "75–110 L" },
    place: CHECKED_BAG,
  },
  {
    inches: 30,
    height: { ar: "76–82 سم", en: "76–82 cm" },
    capacity: { ar: "90–120 لتر", en: "90–120 L" },
    place: { ar: "بتتشحن — راجع حد 158 سم", en: "Checked — mind the 158 cm limit" },
  },
];

export const sizeGuide: Guide = {
  slug: "luggage-size-guide",
  published: "2026-10-26",
  updated: "2026-12-14",
  title: {
    ar: "مقاسات شنط السفر بالسنتيمتر: 20 و22 و24 و26 و28 و30 بوصة",
    en: "Luggage size in cm: 20, 22, 24, 26, 28 and 30 inch chart",
  },
  description: {
    ar: `شنطة 20 بوصة مقاسها حوالي ${dimsText(s20)} سم، و28 بوصة ${dimsText(s28)} سم. جدول كل المقاسات بالسنتيمتر والكيلو واللتر، وأنهي مقاس يدخل الكابينة وأنهي يتشحن.`,
    en: `A 20-inch suitcase is about ${dimsText(s20)} cm and a 28-inch ${dimsText(s28)} cm. Every size from 20 to 30 inches in cm, kilos and litres, and which go in the cabin or the hold.`,
  },
  summary: {
    ar: `شنطة 20 بوصة (طولها حوالي ${s20.heightCm} سم، وبتشيل لحد ${s20.maxKg} كيلو تقريبًا) للكابينة ورحلة لحد 4 أيام. شنطة 24 بوصة (حوالي ${s24.heightCm} سم، لحد ${s24.maxKg} كيلو) لأسبوع. شنطة 28 بوصة (حوالي ${s28.heightCm} سم، لحد ${s28.maxKg} كيلو) لأسبوع لأسبوعين. أكبر من كده لأكتر من أسبوعين، وراجع حد الوزن ومجموع الأبعاد في شركة الطيران.`,
    en: `A 20-inch case (about ${s20.heightCm} cm tall, up to about ${s20.maxKg} kg) is for the cabin and trips of up to 4 days. A 24-inch (about ${s24.heightCm} cm, up to ${s24.maxKg} kg) covers a week. A 28-inch (about ${s28.heightCm} cm, up to ${s28.maxKg} kg) covers one to two weeks. Bigger is for more than two weeks, and check your airline's weight and size limits.`,
  },
  sections: [
    {
      id: "chart",
      title: { ar: "جدول مقاسات شنط السفر", en: "The size chart" },
      blocks: [
        // Every size to scale first: tap a size for its height, width, depth.
        { kind: "sizeVisual", initialInches: 24 },
        {
          kind: "table",
          caption: { ar: "مقاسات شنط السفر", en: "Suitcase sizes" },
          head: [
            { ar: "المقاس", en: "Size" },
            { ar: "الطول برا (بالعجل)", en: "Outside height (with wheels)" },
            { ar: "بتشيل (تقريبًا)", en: "Takes (approx.)" },
            { ar: "السعة", en: "Capacity" },
            { ar: "تكفي", en: "Trip length" },
            { ar: "بتتحط فين", en: "Where it goes" },
          ],
          rows: RANGES.map(({ inches, height, capacity, place }) => {
            const size = spec(inches);
            return [inchCell(size), height, kgCell(size), capacity, tripCell(size), place];
          }),
          note: {
            ar: "الطول والسعة نطاقات تقريبية من جداول مقاسات Delsey وSamsonite وAmerican Tourister، والكيلو تقديرنا لشنط السفر اللي بنبيعها. المقاسات المتاحة لكل موديل مكتوبة في صفحته، ولو محتاج أبعاد موديل معين بالظبط اسألنا على واتساب.",
            en: "Heights and litres are approximate ranges from the Delsey, Samsonite and American Tourister size guides; the kilos are our estimate for the suitcases we sell. Each product page lists the sizes that model comes in. Need the exact dimensions of one model? Ask us on WhatsApp.",
          },
        },
        {
          kind: "cta",
          href: "/guides/suitcase-weight-by-size",
          label: { ar: "كل مقاس بيشيل كام كيلو بالتفصيل", en: "Kilos for every size, in detail" },
        },
      ],
    },
    {
      id: "inches",
      title: { ar: "أحجام شنط السفر: البوصة مش مقياس ثابت", en: "Inches aren't a fixed measure" },
      blocks: [
        {
          kind: "p",
          text: {
            ar: "«20 بوصة» اسم للمقاس أكتر منه قياس. في ماركات بتقيس الجسم من غير العجل والإيد، فشنطة مكتوب عليها 24 بوصة ممكن تبقى 26 أو 27 بوصة شاملة العجل. شركات الطيران بتقيس الشنطة كلها، فالرقم اللي يهمك هو الطول والعرض والعمق بالسنتيمتر شامل العجل.",
            en: "\"20 inch\" is a size name more than a measurement. Some brands measure the body without wheels and handle, so a case sold as 24 inches can be 26–27 inches overall. Airlines measure the whole bag, so the number that matters is height, width and depth in centimetres including wheels.",
          },
        },
        {
          kind: "callout",
          text: {
            ar: "شنط الكابينة 20 بوصة عندنا: ميلانو 55 × 38 × 22 سم، وCalvin Klein ‏55 × 36 × 22 سم.",
            en: "Our 20-inch cabin cases: Milano 55 × 38 × 22 cm, Calvin Klein 55 × 36 × 22 cm.",
          },
        },
        {
          kind: "cta",
          href: "/guides/cabin-bag-size-by-airline",
          label: { ar: "تدخل كابينة أنهي شركة طيران؟", en: "Which airlines' cabins do they fit?" },
        },
      ],
    },
    {
      id: "by-trip",
      title: { ar: "اختار حسب رحلتك", en: "Choose by trip" },
      blocks: [
        {
          kind: "list",
          items: [
            {
              ar: "سفرية شغل أو ويك إند (1–3 أيام): شنطة كابينة 20 بوصة تكفي، ومن غير ما تستنى الشنط.",
              en: "Business trip or weekend (1–3 days): a 20-inch cabin case is enough, with no waiting at the carousel.",
            },
            {
              ar: "أسبوع: 24 بوصة، أو 26 لو بتاخد شوز وهدوم شتوي.",
              en: "A week: 24 inches, or 26 if you're packing shoes and winter clothes.",
            },
            {
              ar: "أسبوع لأسبوعين: 28 بوصة.",
              en: "One to two weeks: 28 inches.",
            },
            {
              ar: "أكتر من أسبوعين أو سفر للشغل برا: 30 بوصة، أو شنطتين بدل واحدة كبيرة عشان الوزن يتوزع.",
              en: "More than two weeks or moving abroad for work: 30 inches, or two cases instead of one big one so the weight is split.",
            },
            {
              ar: "العيلة: طقم شنط سفر 3 قطع (20 + 24 + 28) بيغطي الكابينة والشحن، والشنط بتدخل جوه بعض في التخزين.",
              en: "Families: a 3-piece set (20 + 24 + 28) covers cabin and hold, and the cases nest inside each other for storage.",
            },
          ],
        },
        { kind: "cta", href: "/catalog/travel-sets", label: { ar: "شوف أطقم الشنط", en: "Browse luggage sets" } },
      ],
    },
    {
      id: "limits",
      title: { ar: "الشنطة الكبيرة والوزن ومجموع الأبعاد", en: "Big cases, weight and total size" },
      blocks: [
        {
          kind: "list",
          items: [
            {
              ar: "حد شائع لمجموع أبعاد الشنطة المشحونة (الطول + العرض + العمق) هو 158 سم شامل العجل — زي مصر للطيران. شنط 30 بوصة وأكبر ممكن تعدّي الرقم ده وتتحسب «مقاس زيادة» برسوم.",
              en: "A common cap on a checked bag's total size (length + width + depth) is 158 cm including wheels — EgyptAir uses it, for example. Cases of 30 inches and up can exceed that and be charged as oversize.",
            },
            {
              ar: "حد الوزن المجاني في تذاكر كتير 23 كيلو للشنطة. كل ما الشنطة تكبر، كل ما توصل للحد ده أسرع — وزّنها في البيت.",
              en: "Many fares allow 23 kg per bag for free. The bigger the case, the faster you reach it — weigh it at home.",
            },
            {
              ar: "أقصى وزن لأي شنطة مشحونة غالبًا 32 كيلو، ومش بيتقبل أكتر من كده حتى لو هتدفع.",
              en: "The maximum for any checked bag is usually 32 kg, and heavier bags generally aren't accepted even for a fee.",
            },
          ],
        },
      ],
    },
  ],
  faq: [
    {
      q: { ar: "شنطة 28 بوصة تشيل كام؟", en: "How much does a 28-inch suitcase hold?" },
      a: {
        ar: `لحد ${s28.maxKg} كيلو تقريبًا، وسعتها حوالي 75 لـ 110 لتر حسب العمق والماركة. مقاسها حوالي ${dimsText(s28)} سم بالعجل، وتكفي أسبوع لأسبوعين. بس في الطيارة حد تذاكر كتير ${COMMON_ALLOWANCE_KG} كيلو، وأقصى وزن للشنطة غالبًا ${AIRLINE_MAX_BAG_KG} كيلو شامل وزنها.`,
        en: `Up to about ${s28.maxKg} kg, with a capacity of roughly 75–110 litres depending on depth and brand. It measures around ${dimsText(s28)} cm with wheels and covers one to two weeks. On a plane, though, many tickets allow ${COMMON_ALLOWANCE_KG} kg, and a bag is usually capped at ${AIRLINE_MAX_BAG_KG} kg including the case.`,
      },
    },
    {
      q: { ar: "أنهي مقاس شنطة مناسب لأسبوع؟", en: "What size suitcase do I need for a week?" },
      a: {
        ar: "24 بوصة (60–80 لتر) لأغلب الناس، أو 26 بوصة لو بتاخد شوز كتير أو هدوم شتوي.",
        en: "24 inches (60–80 L) for most people, or 26 inches if you pack lots of shoes or winter clothes.",
      },
    },
    {
      q: { ar: "شنطة 24 بوصة تدخل الكابينة؟", en: "Can a 24-inch suitcase go in the cabin?" },
      a: {
        ar: "لأ. طولها حوالي 61–70 سم، وحد الكابينة في الشركات اللي راجعناها من 51 لـ 56 سم. شنطة الكابينة هي الـ 20 بوصة.",
        en: "No. It's about 61–70 cm tall, while the cabin limits we checked run from 51 to 56 cm. The cabin size is 20 inches.",
      },
    },
    {
      q: { ar: "شنطة 20 بوصة كام سنتيمتر؟", en: "How many centimetres is a 20-inch suitcase?" },
      a: {
        ar: "20 بوصة = 51 سم حسابيًا، لكن شنط الـ 20 بوصة بتكون عادةً 55–56 سم شاملة العجل. ميلانو 20 عندنا 55 × 38 × 22 سم.",
        en: "20 inches is 51 cm on paper, but 20-inch cases usually measure 55–56 cm including wheels. Our Milano 20 is 55 × 38 × 22 cm.",
      },
    },
    {
      q: { ar: "الفرق بين شنطة 26 و28 بوصة إيه؟", en: "What's the difference between a 26 and a 28-inch suitcase?" },
      a: {
        ar: "الـ 28 أطول بحوالي 5–7 سم وبتشيل حوالي 15–30 لتر زيادة. الـ 26 تكفي أسبوع لأسبوعين، والـ 28 أريح للأسبوعين أو لما تاخد هدايا.",
        en: "The 28 is about 5–7 cm taller and holds roughly 15–30 litres more. A 26 covers one to two weeks; a 28 is more comfortable for two weeks or when you bring gifts back.",
      },
    },
  ],
  sources: [
    { label: "Delsey — What size is a small suitcase?", url: "https://us.delsey.com/blogs/travel-guide-and-blog/what-size-is-a-small-suitcase" },
    { label: "Delsey — What size is a medium suitcase?", url: "https://us.delsey.com/blogs/travel-guide-and-blog/what-size-is-a-medium-suitcase" },
    { label: "Delsey — What size is a large suitcase?", url: "https://us.delsey.com/blogs/travel-guide-and-blog/what-size-is-a-large-suitcase" },
    { label: "Samsonite UK — Medium suitcases", url: "https://www.samsonite.co.uk/luggage/medium-suitcases/" },
    { label: "Samsonite UK — Large suitcases", url: "https://www.samsonite.co.uk/luggage/large-suitcases/" },
    { label: "Samsonite Australia — Medium suitcases", url: "https://www.samsonite.com.au/suitcases/medium/" },
    { label: "American Tourister UK — Luggage for long getaways", url: "https://www.americantourister.co.uk/luggage-for-long-getaways/" },
    { label: "IATA — Passenger baggage rules", url: "https://www.iata.org/en/programs/ops-infra/baggage/passenger-baggage-rules/" },
  ],
  related: [
    { href: "/guides/suitcase-weight-by-size", label: { ar: "شنطة السفر بتشيل كام كيلو؟", en: "How many kilos does a suitcase hold?" } },
    { href: "/guides/cabin-bag-size-by-airline", label: { ar: "مقاس ووزن شنطة الكابينة", en: "Cabin bag size and weight" } },
    { href: "/guides/hard-vs-soft-luggage", label: { ar: "شنطة هارد ولا سوفت؟", en: "Hard-shell or soft luggage?" } },
    { href: "/guides/luggage-materials", label: { ar: "الفرق بين خامات شنط السفر", en: "Suitcase materials compared" } },
  ],
};
