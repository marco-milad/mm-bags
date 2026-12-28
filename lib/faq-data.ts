/**
 * FAQ content. Bilingual at the leaf so the page can switch locale without
 * threading translations through a dictionary file for a static page.
 *
 * Keep new categories in sync with the FAQ_CATEGORIES order — the page tabs
 * render in this order.
 *
 * Suitcase numbers come from lib/product/size-specs.ts and delivery times from
 * lib/shipping/shared.ts; don't type either here.
 */
import { ALL_CM, ALL_KG, ALL_TRIPS, spec } from "@/lib/guides/sizes";
import { FREE_SHIPPING_FROM } from "@/lib/checkout/schema";
import {
  AIRLINE_MAX_BAG_KG,
  CHECKED_LINEAR_CM,
  COMMON_ALLOWANCE_KG,
  linearCm,
} from "@/lib/product/size-specs";
import { FAST_AREA_AR, FAST_AREA_EN, TYPICAL_SHIPPING_MAX } from "@/lib/shipping/shared";

export type FAQCategoryId =
  | "shipping"
  | "payment"
  | "returns"
  | "products"
  | "orders";

export type FAQCategory = {
  id: FAQCategoryId;
  ar: string;
  en: string;
};

export type FAQItem = {
  category: FAQCategoryId;
  qAr: string;
  qEn: string;
  aAr: string;
  aEn: string;
};

export const FAQ_CATEGORIES: ReadonlyArray<FAQCategory> = [
  { id: "shipping", ar: "الشحن والتوصيل", en: "Shipping & Delivery" },
  { id: "payment", ar: "الدفع", en: "Payment" },
  { id: "returns", ar: "الإرجاع والضمان", en: "Returns & Warranty" },
  { id: "products", ar: "المنتجات", en: "Products" },
  { id: "orders", ar: "الطلبات", en: "Orders" },
];

export const FAQ_ITEMS: ReadonlyArray<FAQItem> = [
  // ─── Shipping & Delivery ────────────────────────────────────────────
  {
    category: "shipping",
    qAr: "كام يوم التوصيل؟",
    qEn: "How long does delivery take?",
    aAr: `${FAST_AREA_AR}: في نفس اليوم، خلال ساعات من تأكيد الطلب، لأن لينا مركز توزيع في القاهرة. باقي المحافظات: خلال يوم أو اتنين. وبنكلمك نأكد الطلب خلال 24 ساعة.`,
    aEn: `${FAST_AREA_EN}: the same day, within hours of confirming the order, because we have a distribution centre in Cairo. Everywhere else in Egypt: within 1–2 days. We call to confirm every order within 24 hours.`,
  },
  {
    category: "shipping",
    qAr: "فيه توصيل في نفس اليوم؟",
    qEn: "Do you deliver the same day?",
    aAr: `آه، في ${FAST_AREA_AR}. M.M Bags ليها مركز توزيع في القاهرة، فبنوصّل طلبات ${FAST_AREA_AR} في نفس اليوم، خلال ساعات من ما نأكد الطلب معاك. باقي المحافظات بتوصل خلال يوم أو اتنين.`,
    aEn: `Yes, in ${FAST_AREA_EN}. M.M Bags has a distribution centre in Cairo, so orders to ${FAST_AREA_EN} arrive the same day, within hours of confirming the order with you. The rest of Egypt gets its order within 1–2 days.`,
  },
  {
    category: "shipping",
    qAr: "بتوصلوا لكل المحافظات؟",
    qEn: "Do you ship to every governorate?",
    aAr: `آه، بنوصل لكل 27 محافظة في مصر. ${FAST_AREA_AR} في نفس اليوم من تأكيد الطلب، وباقي المحافظات خلال يوم أو اتنين.`,
    aEn: `Yes — we deliver to all 27 governorates: ${FAST_AREA_EN} the same day as confirmation, and the rest of Egypt in 1–2 days.`,
  },
  {
    category: "shipping",
    qAr: "الشحن بكام؟",
    qEn: "How much is shipping?",
    aAr: `أسعار الشحن مبتعديش ${TYPICAL_SHIPPING_MAX} ج لأغلب المحافظات، ومفيش رسوم تحصيل. سعر الشحن بنتفق عليه معاك لما نكلمك نأكد الطلب، علشان كده مش بيتحسب في صفحة الدفع. والشحن مجاني للطلبات من ${FREE_SHIPPING_FROM} ج.م.`,
    aEn: `Shipping stays at or under LE ${TYPICAL_SHIPPING_MAX} for most governorates, with no cash-collection fee. We agree the shipping price with you when we call to confirm the order, so it isn't added at checkout. Orders from LE ${FREE_SHIPPING_FROM} ship free.`,
  },
  {
    category: "shipping",
    qAr: "M.M Bags مقرها فين؟",
    qEn: "Where is M.M Bags based?",
    aAr: "M.M Bags متجر مصري من سوهاج من سنة 1998، ليه فرعين في مدينة طما (شارع الشهداء وشارع العزراء) مفتوحين يوميًا من 11 الصبح لـ 10 بالليل، وبيشحن أونلاين لكل محافظات مصر. ولينا مركز توزيع في القاهرة بيوصّل القاهرة والجيزة في نفس اليوم، وده للتوصيل بس مش فرع للبيع.",
    aEn: "M.M Bags is an Egyptian store from Sohag, founded in 1998, with two branches in Tama (Shohada Street and Al-Ozraa Street) open daily 11 AM – 10 PM, and it ships online to every governorate in Egypt. A distribution centre in Cairo delivers to Cairo and Giza the same day; it handles shipping only and isn't a shop.",
  },
  {
    // People search "2m bags" for the store (2026-12-28): say plainly that
    // it is the same store and which website is ours.
    category: "shipping",
    qAr: "هل 2M Bags هي نفسها M.M Bags؟",
    qEn: "Is 2M Bags the same as M.M Bags?",
    aAr: "آه، هو نفس المتجر. اسمنا M.M Bags، وبيتكتب كمان 2M Bags، ومن هنا جه اسم موقعنا الرسمي 2mbags.com. ده موقعنا الوحيد، وكل طلب بنكلمك نأكده معاك قبل الشحن.",
    aEn: "Yes, it's the same store. Our name is M.M Bags, also written 2M Bags, which is where our official website, 2mbags.com, gets its name. It's our only website, and we call to confirm every order with you before it ships.",
  },

  // ─── Payment ────────────────────────────────────────────────────────
  {
    category: "payment",
    qAr: "طرق الدفع المتاحة؟",
    qEn: "What payment methods do you accept?",
    aAr: "في M.M Bags تقدر تدفع كاش عند الاستلام، أو تحويل InstaPay. الدفع بالكارت والتقسيط مش متاحين حاليًا.",
    aEn: "M.M Bags accepts cash on delivery or an InstaPay transfer. Card payments and instalments aren't available at the moment.",
  },
  {
    category: "payment",
    qAr: "الدفع عند الاستلام بكام رسوم إضافية؟",
    qEn: "Are there extra fees for cash on delivery?",
    aAr: "مفيش أي رسوم تحصيل على الدفع عند الاستلام. بتدفع للمندوب تمن الطلب والشحن اللي اتفقنا عليه بس.",
    aEn: "There's no collection fee on cash on delivery. You pay the courier for the order and the shipping we agreed, nothing more.",
  },
  {
    category: "payment",
    qAr: "إزاي أدفع بـ InstaPay؟",
    qEn: "How do I pay with InstaPay?",
    aAr: "اختار InstaPay في صفحة الدفع وأكّد الطلب، هيظهرلك حساب InstaPay والمبلغ، حوّل وابعت صورة الإيصال على واتساب. الطلب بيتحجز لك ساعتين عمل لحد ما التحويل يوصل. وسعر الشحن بنتفق عليه معاك لما نكلمك.",
    aEn: "Choose InstaPay at checkout and confirm the order; you'll see the InstaPay account and amount. Transfer, then send the receipt on WhatsApp. The order is held for two business hours while the transfer arrives. We agree the shipping price with you when we call.",
  },

  // ─── Returns & Warranty ─────────────────────────────────────────────
  {
    category: "returns",
    qAr: "سياسة الإرجاع إيه؟",
    qEn: "What is your return policy?",
    aAr: "عندك 14 يوم من الاستلام ترجع فيهم المنتج أو تستبدله، طالما بحالته الأصلية ومعاه الفاتورة.",
    aEn: "You have 14 days from delivery to return or exchange the product, as long as it's unused, in its original packaging, with the invoice.",
  },
  {
    category: "returns",
    qAr: "مين بيدفع شحن الإرجاع؟",
    qEn: "Who pays for return shipping?",
    aAr: "لو غيّرت رأيك أو عايز مقاس أو لون تاني، بتدفع شحن الإرجاع (بنفس سعر الشحن لمنطقتك، وبنتفق عليه معاك قبل ما المندوب ييجي). لو فيه عيب تصنيع أو المنتج وصل تالف، M.M Bags بتتحمّل المصاريف كلها.",
    aEn: "If you changed your mind or want another size or colour, you pay the return shipping (the same as the shipping price for your area; we agree it with you before the courier comes). If there's a manufacturing defect or it arrived damaged, M.M Bags covers it in full.",
  },
  {
    category: "returns",
    qAr: "إزاي أرجع منتج؟",
    qEn: "How do I return a product?",
    aAr: "تواصل معانا على WhatsApp وهنرتب الإرجاع.",
    aEn: "Message us on WhatsApp and we'll arrange the return.",
  },
  {
    category: "returns",
    qAr: "في ضمان على المنتجات؟",
    qEn: "Is there a warranty on products?",
    aAr: "آه، ضمان سنة كاملة على عيوب التصنيع.",
    aEn: "Yes — a full one-year warranty against manufacturing defects.",
  },

  // ─── Products ───────────────────────────────────────────────────────
  {
    category: "products",
    qAr: "كل مقاس شنطة بيشيل كام كيلو؟",
    qEn: "How many kilos does each suitcase size hold?",
    aAr: `تقريبًا: ${ALL_KG.ar}. في الطيارة راجع تذكرتك: تذاكر كتير بتسمح بـ ${COMMON_ALLOWANCE_KG} كيلو للشنطة، وأقصى وزن بيتقبل للشنطة الواحدة غالبًا ${AIRLINE_MAX_BAG_KG} كيلو، والاتنين شاملين وزن الشنطة نفسها.`,
    aEn: `Roughly: ${ALL_KG.en}. When you fly, check your ticket: many allow ${COMMON_ALLOWANCE_KG} kg per bag, and the most any single bag can weigh is usually ${AIRLINE_MAX_BAG_KG} kg. Both limits include the case itself.`,
  },
  {
    category: "products",
    qAr: "مقاسات شنط السفر كام سنتيمتر؟",
    qEn: "What are suitcase sizes in centimetres?",
    aAr: `الأبعاد التقريبية (الطول × العرض × العمق) شاملة العجل: ${ALL_CM.ar}. ممكن تفرق حوالي 2 سم من موديل للتاني. الحد الشائع لمجموع أبعاد الشنطة المشحونة ${CHECKED_LINEAR_CM} سم، ومن المقاسات دي الـ 30 بوصة بس اللي بتعدّيه.`,
    aEn: `Approximate height × width × depth, wheels included: ${ALL_CM.en}. Models can differ by about 2 cm. The common limit for a checked bag's three sides added together is ${CHECKED_LINEAR_CM} cm, and only the 30-inch goes over it.`,
  },
  {
    category: "products",
    qAr: "إيه الفرق بين طقم 20/24/28 وطقم 22/26/30؟",
    qEn: "What's the difference between a 20/24/28 and a 22/26/30 set?",
    aAr: `طقم 20/24/28 فيه شنطة كابينة (الـ 20 بوصة)، وقطعه بتشيل لحد ${spec(20).maxKg} و${spec(24).maxKg} و${spec(28).maxKg} كيلو تقريبًا. طقم 22/26/30 أكبر درجة في كل قطعة: لحد ${spec(22).maxKg} و${spec(26).maxKg} و${spec(30).maxKg} كيلو، بس الـ 22 غالبًا بتتشحن مش بتطلع الكابينة. لو سفرك بالطيارة خد 20/24/28، لأن الـ 30 بوصة مجموع أبعادها حوالي ${linearCm(spec(30))} سم والحد الشائع في الطيران ${CHECKED_LINEAR_CM} سم. لو بالعربية أو محتاج مساحة أكبر خد 22/26/30.`,
    aEn: `A 20/24/28 set includes a cabin case (the 20-inch), and its pieces take up to about ${spec(20).maxKg}, ${spec(24).maxKg} and ${spec(28).maxKg} kg. A 22/26/30 set is one step bigger in every piece, up to ${spec(22).maxKg}, ${spec(26).maxKg} and ${spec(30).maxKg} kg, but the 22 usually has to be checked in. If you fly, choose 20/24/28: a 30-inch adds up to about ${linearCm(spec(30))} cm, over the common ${CHECKED_LINEAR_CM} cm airline limit. For car trips or extra room, choose 22/26/30.`,
  },
  {
    category: "products",
    // Not "100% original": the CK / LV collections are inspired designs
    // (owner, 2026-10-28), and this answer is also in the FAQPage JSON-LD.
    qAr: "المنتجات مضمونة؟",
    qEn: "Are the products guaranteed?",
    aAr: "آه، كل منتج عليه ضمان سنة ضد عيوب الصناعة، وتقدر ترجعه خلال 14 يوم. منتجات تشكيلتي Calvin Klein و LV تصميمات مستوحاة (inspired)، مش من إنتاج البراندات دي.",
    aEn: "Yes — every product has a one-year warranty against manufacturing defects and a 14-day return window. The Calvin Klein and LV collections are inspired designs, not made by those brands.",
  },
  {
    category: "products",
    qAr: "في مقاسات مختلفة؟",
    qEn: "Do you offer different sizes?",
    aAr: `آه، شنط السفر عندنا 6 مقاسات: 20 و22 و24 و26 و28 و30 بوصة، من شنطة كابينة بتشيل لحد ${spec(20).maxKg} كيلو لشنطة كبيرة بتشيل لحد ${spec(30).maxKg} كيلو تقريبًا. في موديلات بتتباع شنطة لوحدها وموديلات طقم، والمقاسات المتاحة لكل موديل مكتوبة في صفحته.`,
    aEn: `Yes — our suitcases come in six sizes: 20, 22, 24, 26, 28 and 30 inch, from a cabin case that takes up to ${spec(20).maxKg} kg to a large one that takes about ${spec(30).maxKg} kg. Some models are sold as single cases and some as sets; each model's page lists the sizes it comes in.`,
  },
  {
    category: "products",
    qAr: "إيه مقاس شنطة الكابينة المسموح في الطيارة؟",
    qEn: "What size cabin bag is allowed on a plane?",
    // Kept in step with lib/guides/cabin-by-airline.ts (checked 2026-10-14).
    aAr: "مفيش مقاس واحد لكل الشركات، والمقاس دايمًا شامل العجل. مصر للطيران 55 × 40 × 23 سم ولحد 8 كيلو، والعربية للطيران 55 × 40 × 20 سم و7 كيلو. مقاس IATA ‏56 × 45 × 25 مرجع عام مش قاعدة، وأكبر من حد شركات كتير. التفاصيل في دليل «مقاس ووزن شنطة الكابينة»، وراجع شروط شركتك قبل السفر.",
    aEn: "There's no single size for every airline, and sizes always include wheels. EgyptAir allows 55 × 40 × 23 cm and up to 8 kg; Air Arabia 55 × 40 × 20 cm and 7 kg. IATA's 56 × 45 × 25 is a general reference, not a rule, and is bigger than many airlines allow. Details are in our \"Cabin bag size and weight\" guide — always check your airline's rules before you fly.",
  },
  {
    category: "products",
    qAr: "إزاي أختار المقاس المناسب؟",
    qEn: "How do I pick the right size?",
    aAr: `حسب مدة السفر: ${ALL_TRIPS.ar}. لو مسافر بالطيارة شوف الوزن المسموح في تذكرتك كمان: شنطة 24 بوصة أنسب لتذكرة ${COMMON_ALLOWANCE_KG} كيلو. ولو لسه محتار، دليل المقاسات في الموقع بيسألك 3 أسئلة ويرشحلك المقاس.`,
    aEn: `Go by trip length: ${ALL_TRIPS.en}. If you're flying, check the weight on your ticket too: a 24-inch is the easiest fit for a ${COMMON_ALLOWANCE_KG} kg allowance. Still unsure? The size guide on the site asks three questions and suggests a size.`,
  },

  // ─── Orders ─────────────────────────────────────────────────────────
  {
    category: "orders",
    qAr: "إزاي أتابع طلبي؟",
    qEn: "How do I track my order?",
    aAr: "من خلال صفحة /track أو الرابط في رسالة التأكيد.",
    aEn: "Through the /track page or the link in your confirmation message.",
  },
  {
    category: "orders",
    qAr: "أقدر أغير طلبي بعد ما أكده؟",
    qEn: "Can I change my order after confirming it?",
    aAr: "تواصل معانا خلال ساعة من تأكيد الطلب وهنقدر نعدله.",
    aEn: "Contact us within one hour of confirming and we can update it.",
  },
  {
    category: "orders",
    qAr: "طلبي تأخر، أعمل إيه؟",
    qEn: "My order is delayed — what should I do?",
    aAr: "تواصل معانا على WhatsApp فوراً وهنتابع الشحنة معاك.",
    aEn: "Message us on WhatsApp right away and we'll track the shipment with you.",
  },
];
