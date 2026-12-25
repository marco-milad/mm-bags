import { sizeSpec } from "@/lib/product/size-specs";

/**
 * Search titles, description leads and on-page copy for the travel
 * collections, in the words Egyptian shoppers type (keyword research
 * 2026-12-23): "سيليكون" and "فايبر" rather than PP / ABS, "طقم … قطع"
 * rather than "باقات".
 *
 * The collection's own name stays the H1, menu label and breadcrumb. The
 * title and lead replace the <title> and the start of the meta description;
 * the intro, questions and links are shown under the products. Arabic only:
 * the English pages keep their names and descriptions.
 *
 * Every line states facts about the range (material, sizes, piece counts).
 * When the range changes, check that collection's lines. Prices are never
 * written here: the page appends the live starting price. Kilos come from
 * the size table (lib/product/size-specs.ts), so they can't drift from it.
 */

export type CollectionSeo = {
  /** Replaces the collection name in <title> (the layout adds " · M.M Bags"). */
  titleAr: string;
  /** Replaces the collection's own description at the start of the meta description. Omit to keep it. */
  leadAr?: string;
  /**
   * Sub-collections left out of the "الأسعار تبدأ من" price: a suitcase page
   * should not quote the price of a makeup case.
   */
  priceExcludeSubSlugs?: readonly string[];
  /** Paragraphs of the "عن …" section under the products. */
  introAr?: readonly string[];
  /** Questions under the intro. The page adds delivery and returns after them. */
  faqAr?: readonly { q: string; a: string }[];
  /** "روابط مفيدة": guides and related collections. href has no locale prefix. */
  linksAr?: readonly { href: string; label: string }[];
};

/** "حوالي 30 كيلو" for a suitcase size, from the size table. */
function kg(inches: number): string {
  const spec = sizeSpec(inches);
  if (!spec) throw new Error(`collection-seo: no size spec for ${inches}"`);
  return `${spec.maxKg} كيلو`;
}

const LINK = {
  silicone: { href: "/catalog/silicone-luggage", label: "كل شنط السفر السيليكون (PP)" },
  allTravel: { href: "/catalog/travel-bags", label: "كل شنط السفر" },
  sets: { href: "/catalog/travel-sets", label: "أطقم شنط سفر 3 و5 قطع" },
  twoPiece: { href: "/catalog/two-piece-sets", label: "أطقم شنط سفر قطعتين" },
  materials: { href: "/guides/luggage-materials", label: "السيليكون أحسن ولا الفايبر؟ الفرق بين الخامات" },
  hardSoft: { href: "/guides/hard-vs-soft-luggage", label: "شنطة سيليكون ولا قماش؟" },
  sizes: { href: "/guides/luggage-size-guide", label: "دليل مقاسات شنط السفر" },
  weight: { href: "/guides/suitcase-weight-by-size", label: "الشنطة بتشيل كام كيلو حسب المقاس" },
  cabin: { href: "/guides/cabin-bag-size-by-airline", label: "مقاس شنطة الكابينة لكل شركة طيران" },
  prices: { href: "/guides/luggage-prices-egypt", label: "أسعار شنط السفر في مصر" },
  bridal: { href: "/guides/bridal-luggage-set", label: "طقم شنط سفر للعروسة: تختاري إيه" },
  umrah: { href: "/guides/umrah-gulf-luggage", label: "شنط السفر للعمرة والخليج" },
} as const;

/** The same answer on every PP page. */
const PP_BREAK =
  "الـ PP (اللي بيتقال عليه «سيليكون») خامة مرنة: بتتني مع الخبطة وترجع لشكلها، فنادرًا ما بتتكسر، وده معنى «ضد الكسر». الـ ABS (الفايبر) أنشف وممكن يشرخ مع خبطة قوية.";

export const COLLECTION_SEO: Readonly<Record<string, CollectionSeo>> = {
  "travel-bags": {
    titleAr: "شنط سفر سيليكون وفايبر بكل المقاسات",
    leadAr:
      "شنط سفر PP سيليكون وABS فايبر من 18 لـ 32 بوصة: شنط لوحدها وأطقم 2 و3 و4 و5 قطع.",
    priceExcludeSubSlugs: ["travel-accessories"],
    introAr: [
      "عندنا شنط سفر هارد بخامتين: PP اللي بيتقال عليه في السوق «سيليكون»، ودي خامة مرنة ضد الكسر، وABS اللي بيتقال عليه «فايبر»، وده أنشف وأرخص. المقاسات من 18 لـ 32 بوصة، ومقاسات وخامة كل موديل مكتوبة في صفحته.",
      "تقدر تاخد الشنطة لوحدها أو طقم: قطعتين، أو 3 قطع (صغيرة ووسط وكبيرة)، أو 4 و5 قطع. والتشكيلات: Milano وAirPlane وET وP.P Samsonite، وأطقم وشنط بألوان كتير.",
    ],
    faqAr: [
      {
        q: "أشتري شنطة سفر سيليكون ولا فايبر؟",
        a: "لو بتسافر كتير أو هتشحن الشنطة في الطيارة، السيليكون (PP) أحسن لأنه مرن وضد الكسر. الفايبر (ABS) أرخص ومناسب لو بتسافر مرة أو مرتين في السنة.",
      },
      {
        q: "أختار شنطة سفر مقاس كام؟",
        a: `الـ 20 بوصة مقاس كابينة وبتشيل حوالي ${kg(20)}. الـ 24 والـ 26 وسط (حوالي ${kg(24)} و${kg(26)}). الـ 28 والـ 30 كبيرة للشحن (حوالي ${kg(28)} و${kg(30)}).`,
      },
      {
        q: "طقم شنط السفر 3 قطع فيه إيه؟",
        a: "شنطة صغيرة ووسط وكبيرة: 20 و24 و28 بوصة، أو 22 و26 و30، حسب الموديل. وفي أغلب الموديلات تقدر تاخد أي شنطة من الطقم لوحدها.",
      },
    ],
    linksAr: [LINK.silicone, LINK.sets, LINK.materials, LINK.sizes, LINK.weight, LINK.prices],
  },
  "silicone-luggage": {
    titleAr: "شنط سفر سيليكون ضد الكسر: شنط وأطقم PP",
    leadAr:
      "شنط سفر PP سيليكون مرنة ضد الكسر، مقاسات 22 و26 و30 بوصة: شنط لوحدها وأطقم قطعتين و3 و4 و5 قطع.",
    introAr: [
      "اللي بيتقال عليه في السوق «سيليكون» هو البولي بروبلين (PP)، ومش سيليكون فعلًا. ميزته إنه مرن: بيتني مع الخبطة ويرجع لشكله، علشان كده بيتقال عليه «ضد الكسر»، وبيستحمل رمي الشنط في المطار أكتر من الـ ABS (الفايبر) الناشف. وهو كمان من أخف الخامات الهارد.",
      "هنا كل شنط الـ PP عندنا من كل التشكيلات: Milano وAirPlane وET وP.P Samsonite، وشنط بألوان لوحدها. المقاسات 22 (صغيرة) و26 (وسط) و30 (كبيرة)، لوحدها أو أطقم.",
    ],
    faqAr: [
      { q: "الشنط السيليكون بتتكسر؟", a: PP_BREAK },
      {
        q: "شنطة السفر السيليكون ولا الفايبر أحسن؟",
        a: "السيليكون (PP) أخف وأمرن، ومناسب لو بتسافر كتير أو بتشحن الشنطة. الفايبر (ABS) أرخص وأنشف، ومناسب للسفر من وقت للتاني.",
      },
      {
        q: "أعرف إزاي إن الشنطة سيليكون بجد؟",
        a: "اضغط على نص الجسم بصباعك: الـ PP بيدخل ويرجع، والـ ABS ناشف ومش بيتحرك. وفي موقعنا خامة كل شنطة مكتوبة في صفحتها.",
      },
      {
        q: "الشنط السيليكون مقاسات كام وبتشيل كام كيلو؟",
        a: `22 بوصة (حوالي ${kg(22)})، و26 بوصة (حوالي ${kg(26)})، و30 بوصة (حوالي ${kg(30)}). الـ 22 غالبًا أكبر من مقاس الكابينة، فاتأكد من شركة الطيران.`,
      },
    ],
    linksAr: [LINK.materials, LINK.hardSoft, LINK.weight, LINK.allTravel],
  },
  "travel-sets": {
    titleAr: "طقم شنط سفر 3 و5 قطع سيليكون وفايبر",
    leadAr:
      "أطقم شنط سفر 3 قطع (صغيرة ووسط وكبيرة) و5 قطع، PP سيليكون وABS فايبر، بألوان كتير.",
    introAr: [
      "الطقم 3 قطع فيه شنطة صغيرة ووسط وكبيرة. عندنا أطقم ABS فايبر مقاسات 20 و24 و28 بوصة، وطقم PP سيليكون ضد الكسر مقاسات 22 و26 و30، وطقم Moon 5 قطع.",
      "تقدر تاخد الطقم كامل أو أي شنطة منه لوحدها، وسعر كل اختيار مكتوب في صفحة المنتج.",
    ],
    faqAr: [
      {
        q: "مقاسات طقم شنط السفر 3 قطع كام؟",
        a: `حسب الموديل: 20 و24 و28 بوصة، أو 22 و26 و30. الشنطة الكبيرة بتشيل حوالي ${kg(28)} (28 بوصة) أو ${kg(30)} (30 بوصة).`,
      },
      {
        q: "طقم 3 قطع ولا 5 قطع؟",
        a: "الـ 3 قطع كفاية لأغلب الرحلات. الـ 5 قطع بيزوّد شنطتين، ومناسب للعيلة أو لجهاز العروسة. مقاسات كل طقم مكتوبة في صفحته.",
      },
      {
        q: "أعرف منين إن الطقم سيليكون ولا فايبر؟",
        a: "خامة كل طقم مكتوبة في صفحته: «PP سيليكون» أو «ABS فايبر». السيليكون مرن وضد الكسر، والفايبر أنشف وأرخص.",
      },
    ],
    linksAr: [LINK.bridal, LINK.twoPiece, LINK.silicone, LINK.materials, LINK.sizes],
  },
  "two-piece-sets": {
    titleAr: "طقم شنط سفر قطعتين بمقاسات مختلفة",
    leadAr: "طقم شنط سفر من قطعتين: 20 و28، 22 و26، 22 و30، أو 24 و28 بوصة.",
    introAr: [
      "طقم القطعتين فيه شنطتين بمقاسين مختلفين، ومناسب للرحلات اللي مش محتاجة طقم 3 قطع كامل.",
      "المقاسات: طقم 20 و28، وطقم 24 و28 (ABS فايبر)، وطقم 22 و26، وطقم 22 و30 (PP سيليكون ضد الكسر).",
    ],
    faqAr: [
      {
        q: "أنهي طقم قطعتين أختاره؟",
        a: "لو هتشحن شنطة وتاخد التانية معاك في الطيارة، اختار طقم فيه 20 بوصة: ده مقاس الكابينة، والمسموح بيختلف شوية من شركة للتانية. الـ 22 غالبًا أكبر من المسموح في الكابينة.",
      },
      {
        q: "طقم القطعتين بيشيل كام كيلو؟",
        a: `الـ 20 بوصة حوالي ${kg(20)}، والـ 22 حوالي ${kg(22)}، والـ 24 حوالي ${kg(24)}، والـ 26 حوالي ${kg(26)}، والـ 28 حوالي ${kg(28)}، والـ 30 حوالي ${kg(30)}.`,
      },
    ],
    linksAr: [LINK.cabin, LINK.weight, LINK.sets, LINK.umrah],
  },
  "milano-series": {
    titleAr: "شنط سفر ميلانو سيليكون وفايبر: شنط وأطقم",
    leadAr:
      "شنط سفر Milano من PP سيليكون وABS فايبر: شنط لوحدها وأطقم 3 و5 قطع، من 18 لـ 32 بوصة.",
    introAr: [
      "Milano ماركة شنط سفر معروفة في السوق المصري من مصنع Talgo، وعندنا التشكيلة كلها بالخامتين: PP سيليكون ضد الكسر وABS فايبر.",
      "موديلات الـ PP مقاسات 22 و26 و30 بوصة، لوحدها أو أطقم 3 و5 قطع. موديلات الـ ABS غالبًا 20 و24 و28، وفيه طقم بيراميد 4 قطع وطقم فاميلي 5 قطع من 18 لـ 32 بوصة.",
    ],
    faqAr: [
      {
        q: "شنط Milano سيليكون ولا فايبر؟",
        a: "الاتنين. خامة كل موديل مكتوبة في صفحته: «PP سيليكون» أو «ABS فايبر».",
      },
      {
        q: "أقدر أشتري شنطة Milano لوحدها؟",
        a: "أيوه، أغلب موديلات Milano بتتباع شنطة لوحدها بأي مقاس من مقاساتها، أو طقم.",
      },
      { q: "شنط Milano السيليكون بتتكسر؟", a: PP_BREAK },
    ],
    linksAr: [LINK.silicone, LINK.materials, LINK.sizes, LINK.weight],
  },
  "airplane-bags": {
    titleAr: "طقم شنط سفر 4 قطع و3 قطع — تشكيلة AirPlane",
    introAr: [
      "تشكيلة AirPlane أطقم شنط سفر 3 و4 قطع بمقاسات 22 و26 و30 بوصة. AirPlane فلاور (4 قطع) وAirPlane جيرني (3 قطع) من PP سيليكون ضد الكسر، وBS 050 (4 قطع) من ABS فايبر.",
      "كل شنطة فيها قفل رقمي وسوستة توسيع وعجل مزدوج 360 درجة.",
    ],
    faqAr: [
      {
        q: "طقم شنط السفر 4 قطع فيه إيه؟",
        a: "3 شنط سفر 22 و26 و30 بوصة، ومعاهم شنطة Travel case صغيرة للحاجات اللي بتحتاجها في إيدك.",
      },
      {
        q: "أقدر آخد شنطة واحدة من الطقم؟",
        a: "أيوه، أي شنطة سفر من الطقم بتتباع لوحدها.",
      },
    ],
    linksAr: [LINK.silicone, LINK.sets, LINK.sizes],
  },
  "egyptian-traveller": {
    titleAr: "طقم شنط سفر سيليكون 3 قطع بقفل رقمي — تشكيلة ET",
    introAr: [
      "تشكيلة ET (المسافر المصري) أطقم شنط سفر 3 قطع من PP سيليكون ضد الكسر، مقاسات 22 و26 و30 بوصة.",
      "كل شنطة فيها قفل رقمي وسوستة توسيع وعجل مزدوج 360 درجة، وتقدر تاخد أي شنطة لوحدها.",
    ],
    faqAr: [
      {
        q: "سوستة التوسيع بتعمل إيه؟",
        a: "بتكبّر مساحة الشنطة شوية لما تحتاج، زي في رحلة الرجوع بالهدايا.",
      },
      {
        q: "طقم ET بيشيل كام كيلو؟",
        a: `الـ 22 بوصة حوالي ${kg(22)}، والـ 26 حوالي ${kg(26)}، والـ 30 حوالي ${kg(30)}.`,
      },
    ],
    linksAr: [LINK.silicone, LINK.weight, LINK.materials],
  },
  "pp-samsonite": {
    titleAr: "طقم شنط سفر سامسونايت PP سيليكون 3 قطع",
    leadAr:
      "أطقم شنط سفر P.P Samsonite 3 قطع من PP سيليكون ضد الكسر، مقاسات 22 و26 و30 بوصة، بعجل مزدوج 360 درجة، وكل شنطة بتتباع لوحدها.",
    introAr: [
      "تشكيلة P.P Samsonite أطقم شنط سفر 3 قطع من PP سيليكون ضد الكسر: صغيرة 22 ووسط 26 وكبيرة 30 بوصة، بعجل مزدوج 360 درجة.",
      "فيها 3 موديلات: ريبل وسترايب وكروس، وتقدر تاخد الطقم كامل أو أي شنطة لوحدها.",
    ],
    faqAr: [
      { q: "شنط P.P Samsonite سيليكون ولا فايبر؟", a: `PP سيليكون. ${PP_BREAK}` },
      {
        q: "طقم P.P Samsonite بيشيل كام كيلو؟",
        a: `الـ 22 بوصة حوالي ${kg(22)}، والـ 26 حوالي ${kg(26)}، والـ 30 حوالي ${kg(30)}.`,
      },
    ],
    linksAr: [LINK.silicone, LINK.materials, LINK.weight],
  },
  "fabric-luggage": {
    titleAr: "شنط سفر قماش ترولي بعجل: شنط وأطقم",
    leadAr: "شنط سفر ترولي قماش بعجل 360 درجة، مقاسات 20 و24 و28 و32 بوصة، لوحدها أو طقم 4 قطع.",
    introAr: [
      "شنط السفر القماش (السوفت) بتتني شوية وفيها جيوب من برا، فمناسبة للكابينة والرحلات السريعة، وللسفر بالعربية أو الأتوبيس.",
      "متاح دلوقتي طقم POLO SUPER: 4 قطع 20 و24 و28 و32 بوصة، بعجلات مزدوجة بتلف 360 درجة، وتقدر تاخد الطقم كامل أو أي شنطة لوحدها.",
    ],
    faqAr: [
      {
        q: "شنطة السفر القماش ولا السيليكون، أنهي أحسن؟",
        a: "السيليكون (PP) بيحمي الحاجات اللي بتتكسر أكتر، ومناسب للشنطة اللي هتتشحن. القماش بيتني وفيه جيوب برا، ومناسب للكابينة والرحلات السريعة. لو هتشحن هدايا أو حاجات بتتكسر، خد سيليكون.",
      },
      {
        q: "أنهي مقاس أخده للكابينة؟",
        a: "الـ 20 بوصة هو مقاس الكابينة، والمسموح بيختلف شوية من شركة للتانية. الـ 24 والـ 28 والـ 32 للشحن.",
      },
      {
        q: "طقم الشنط القماش بيشيل كام كيلو؟",
        a: `الـ 20 بوصة حوالي ${kg(20)}، والـ 24 حوالي ${kg(24)}، والـ 28 حوالي ${kg(28)}، والـ 32 حوالي ${kg(32)}.`,
      },
    ],
    linksAr: [LINK.hardSoft, LINK.cabin, LINK.weight, LINK.silicone],
  },
};

export function collectionSeo(slug: string): CollectionSeo | undefined {
  return COLLECTION_SEO[slug];
}
