import { COMMON_ALLOWANCE_KG } from "@/lib/product/size-specs";
import { FAST_AREA_AR, FAST_AREA_EN, FAST_DELIVERY_HOURS } from "@/lib/shipping/shared";
import { inchCell, kgCell, spec } from "./sizes";
import type { Bi, Cell, Guide } from "./types";

const s20 = spec(20);
const s22 = spec(22);
const s24 = spec(24);
const s26 = spec(26);
const s28 = spec(28);
const s30 = spec(30);

/** "20 بوصة (لحد 10 كيلو)" */
const piece = (s: typeof s20): Cell => {
  const size = inchCell(s);
  const kg = kgCell(s);
  return { ar: `${size.ar} (${kg.ar})`, en: `${size.en} (${kg.en.toLowerCase()})` };
};
const bi = (ar: string, en: string): Bi => ({ ar, en });

export const bridalSet: Guide = {
  slug: "bridal-luggage-set",
  published: "2026-12-14",
  updated: "2026-12-14",
  title: {
    ar: "طقم شنط السفر للعروسة: كام قطعة وأنهي مقاسات؟",
    en: "Bridal luggage set: how many pieces and which sizes?",
  },
  description: {
    ar: "طقم شنط العروسة 3 قطع ولا 5؟ ومقاسات 20/24/28 ولا 22/26/30؟ كل قطعة بتنفع في إيه، وإزاي تختاري اللون، وإمتى تطلبي.",
    en: "A 3-piece or 5-piece bridal set? 20/24/28 or 22/26/30? What each piece is good for, how to pick the colour, and when to order.",
  },
  summary: {
    ar: `طقم 3 قطع بيغطي اللي العروسة محتاجاه: شنطة كبيرة ووسط وصغيرة. خدي مقاسات 20/24/28 لو فيه سفر بالطيارة، لأن الـ 20 مقاس كابينة، و22/26/30 لو عايزة مساحة أكبر للهدوم والبيت. طقم 5 قطع بيزوّد شنطتين صغيرين للمكياج والحاجات اليومية.`,
    en: `A 3-piece set covers what a bride needs: a large, a medium and a small case. Choose 20/24/28 if you're flying, because the 20 is the cabin size, or 22/26/30 for more room for clothes and home things. A 5-piece set adds two small bags for make-up and everyday items.`,
  },
  sections: [
    {
      id: "pieces",
      title: { ar: "طقم شنط سفر 3 قطع ولا 5 قطع؟", en: "3-piece or 5-piece set?" },
      blocks: [
        {
          kind: "table",
          caption: { ar: "الفرق بين طقم 3 قطع و5 قطع", en: "3-piece vs 5-piece sets" },
          head: [
            { ar: "النقطة", en: "Point" },
            { ar: "3 قطع", en: "3 pieces" },
            { ar: "5 قطع", en: "5 pieces" },
          ],
          rows: [
            [
              { ar: "فيه إيه", en: "What's in it" },
              { ar: "كبيرة ووسط وصغيرة", en: "Large, medium and small" },
              { ar: "نفس التلاتة + شنطتين صغيرين", en: "The same three plus two small bags" },
            ],
            [
              { ar: "يناسب مين", en: "Who it suits" },
              { ar: "اللي عندها شنطة مكياج أو شنطة يد كويسة", en: "Someone who already has a vanity case or handbag" },
              { ar: "اللي عايزة كل حاجة لون واحد وشكل واحد", en: "Someone who wants everything to match" },
            ],
            [
              { ar: "السعر", en: "Price" },
              { ar: "أقل", en: "Lower" },
              { ar: "أعلى من طقم الـ 3 من نفس الموديل", en: "Higher than the 3-piece set of the same model" },
            ],
          ],
        },
        {
          kind: "p",
          text: {
            ar: "مفيش عدد لازم. لو الميزانية محدودة، شنطتين كويسين (كبيرة وصغيرة) أحسن من طقم كامل هتستعملي نصه.",
            en: "There's no required number. On a tight budget, two cases you'll use (a large and a small) beat a full set that half sits in the wardrobe.",
          },
        },
        {
          kind: "cta",
          href: "/catalog/travel-sets",
          label: { ar: "شوفي أطقم شنط السفر 3 قطع", en: "See 3-piece luggage sets" },
        },
      ],
    },
    {
      id: "sizes",
      title: { ar: "مقاسات 20/24/28 ولا 22/26/30؟", en: "20/24/28 or 22/26/30?" },
      blocks: [
        {
          kind: "table",
          caption: { ar: "كل قطعة بتنفع في إيه", en: "What each piece is for" },
          head: [
            { ar: "القطعة", en: "Piece" },
            { ar: "طقم 20/24/28", en: "20/24/28 set" },
            { ar: "طقم 22/26/30", en: "22/26/30 set" },
            { ar: "تنفع في", en: "Good for" },
          ],
          rows: [
            [
              bi("الصغيرة", "Small"),
              piece(s20),
              piece(s22),
              bi("شنطة ليلة الفرح والفندق، وسفرية كام يوم", "The wedding night and hotel, short trips"),
            ],
            [
              bi("الوسط", "Medium"),
              piece(s24),
              piece(s26),
              bi("شهر العسل لأسبوع", "A week's honeymoon"),
            ],
            [
              bi("الكبيرة", "Large"),
              piece(s28),
              piece(s30),
              bi("نقل الهدوم للبيت الجديد، وبعدها تخزين الشتوي والمفارش", "Moving clothes to the new home, then storing winter things and linen"),
            ],
          ],
          note: {
            ar: "الأوزان تقريبية، وهي وزن الحاجات اللي جوه الشنطة.",
            en: "Weights are approximate and are for what goes inside.",
          },
        },
        {
          kind: "list",
          items: [
            {
              ar: `شهر العسل بالطيارة: 20/24/28. الـ 20 هي مقاس الكابينة، والـ 24 أسهل تفضل تحت ${COMMON_ALLOWANCE_KG} كيلو، الحد الشائع في التذاكر.`,
              en: `Flying for the honeymoon: 20/24/28. The 20 is the cabin size, and the 24 is easier to keep under ${COMMON_ALLOWANCE_KG} kg, the common ticket limit.`,
            },
            {
              ar: "السفر بالعربية أو تجهيز البيت: 22/26/30، أكبر درجة في كل شنطة.",
              en: "Travelling by car or setting up home: 22/26/30, one step bigger in every case.",
            },
          ],
        },
        {
          kind: "cta",
          href: "/guides/suitcase-weight-by-size",
          label: { ar: "الوزن والأبعاد لكل مقاس", en: "Weight and dimensions for every size" },
        },
      ],
    },
    {
      id: "colour",
      title: { ar: "لون شنط العروسة", en: "Choosing the colour" },
      blocks: [
        {
          kind: "list",
          items: [
            {
              ar: "بيج وكشميري وروز فاتح: الألوان اللي بتمشي مع جهاز العروسة، ومحتاجة مسحة بقماشة مبلولة بعد كل سفرية.",
              en: "Beige, kashmir and light pink go with a bridal trousseau; give them a wipe with a damp cloth after each trip.",
            },
            {
              ar: "أسود وكحلي وفضي: أعملي لو هتسافري كتير، وينفعوا ليكي ولجوزك.",
              en: "Black, navy and silver are more practical if you'll travel often, and work for both of you.",
            },
            {
              ar: "فستقي وموف وبترولي: مميزين، وبتلاقي شنطتك على سير المطار من بعيد.",
              en: "Pistachio, mauve and petrol blue stand out, so you spot your case on the belt from a distance.",
            },
          ],
        },
        {
          kind: "callout",
          text: {
            ar: "مش كل لون موجود في كل موديل. الألوان المتاحة دلوقتي ظاهرة في صفحة كل طقم.",
            en: "Not every colour comes in every model. The colours available now are on each set's page.",
          },
        },
        {
          kind: "cta",
          href: "/catalog/milano-series",
          label: { ar: "ألوان مجموعة ميلانو", en: "Milano series colours" },
        },
      ],
    },
    {
      id: "before-you-order",
      title: { ar: "قبل ما تطلبي", en: "Before you order" },
      blocks: [
        {
          kind: "list",
          items: [
            {
              ar: `اطلبي قبل الفرح بأسبوعين على الأقل، عشان لو حبيتي تبدلي. التوصيل في ${FAST_AREA_AR} بياخد أقل من ${FAST_DELIVERY_HOURS} ساعة من تأكيد الطلب، وفي باقي المحافظات 2–3 أيام من الطلب.`,
              en: `Order at least two weeks before the wedding, in case you want to exchange. Delivery takes under ${FAST_DELIVERY_HOURS} hours from confirmation in ${FAST_AREA_EN}, and 2–3 days from ordering elsewhere.`,
            },
            {
              ar: "افتحي الطقم أول ما يوصل: جربي العجل والإيد والسوستة والقفل لكل قطعة.",
              en: "Open the set as soon as it arrives and try the wheels, handle, zip and lock on every piece.",
            },
            {
              ar: "عندك 14 يوم للإرجاع أو الاستبدال لو المنتج بحالته ومعاه الفاتورة، وضمان سنة ضد عيوب الصناعة.",
              en: "You have 14 days to return or exchange it unused with the invoice, and a one-year warranty against manufacturing defects.",
            },
          ],
        },
        {
          kind: "cta",
          href: "/guides/luggage-prices-egypt",
          label: { ar: "أسعار الأطقم دلوقتي", en: "Current set prices" },
        },
      ],
    },
  ],
  faq: [
    {
      q: { ar: "طقم شنط العروسة بيكون كام قطعة؟", en: "How many pieces are in a bridal luggage set?" },
      a: {
        ar: "أغلب الأطقم عندنا 3 قطع: كبيرة ووسط وصغيرة. في كمان أطقم 5 قطع فيها شنطتين صغيرين زيادة للمكياج والحاجات اليومية، وأطقم قطعتين لو عايزة الأساسيات بس.",
        en: "Most of our sets have three: large, medium and small. There are also 5-piece sets with two extra small bags for make-up and everyday items, and two-piece sets if you only want the basics.",
      },
    },
    {
      q: { ar: "أنهي مقاس لشهر العسل؟", en: "Which size for a honeymoon?" },
      a: {
        ar: `لأسبوع، شنطة 24 بوصة (لحد ${s24.maxKg} كيلو تقريبًا) ومعاها شنطة كابينة 20 بوصة. لأسبوعين خدي 26 أو 28، وراجعي الوزن المسموح في التذكرة.`,
        en: `For a week, a 24-inch case (up to about ${s24.maxKg} kg) plus a 20-inch cabin case. For two weeks take a 26 or 28, and check the weight on your ticket.`,
      },
    },
    {
      q: { ar: "الطقم بياخد مكان كبير في التخزين؟", en: "Does a set take up a lot of storage space?" },
      a: {
        ar: "لأ، شنط الطقم بتدخل جوه بعض: الصغيرة في الوسط، والاتنين في الكبيرة. فالـ 3 قطع بياخدوا مكان الشنطة الكبيرة بس.",
        en: "No. The cases nest: the small one inside the medium, and both inside the large. Three pieces take the space of the large one.",
      },
    },
  ],
  related: [
    { href: "/guides/luggage-prices-egypt", label: { ar: "أسعار شنط السفر في مصر", en: "Suitcase prices in Egypt" } },
    { href: "/guides/luggage-materials", label: { ar: "الفرق بين خامات شنط السفر", en: "Suitcase materials compared" } },
    { href: "/guides/luggage-size-guide", label: { ar: "دليل مقاسات شنط السفر", en: "Suitcase size guide" } },
    { href: "/catalog/two-piece-sets", label: { ar: "أطقم قطعتين", en: "Two-piece sets" } },
  ],
};
