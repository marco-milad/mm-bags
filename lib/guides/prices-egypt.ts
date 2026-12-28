import { FREE_SHIPPING_THRESHOLD } from "@/lib/checkout/schema";
import { FAST_AREA_AR, FAST_AREA_EN } from "@/lib/shipping/shared";
import type { Guide } from "./types";

/**
 * No price is written in this file: the `livePrices` block reads the
 * catalogue on every request (its route is dynamic, see
 * app/[locale]/guides/luggage-prices-egypt). The only amount here is the
 * free-shipping threshold, taken from checkout.
 */
const freeFrom = FREE_SHIPPING_THRESHOLD.toLocaleString("en-US");

export const pricesEgypt: Guide = {
  slug: "luggage-prices-egypt",
  published: "2026-12-14",
  updated: "2026-12-14",
  title: {
    ar: "أسعار شنط السفر في مصر النهارده: أطقم وشنط مفردة",
    en: "Suitcase prices in Egypt, live from our store",
  },
  description: {
    ar: "أسعار شنط السفر وأطقم 3 قطع و5 قطع في M.M Bags، متحدّثة من المتجر مباشرة، وإيه اللي بيفرّق السعر: عدد القطع، المقاس، والخامة.",
    en: "Current M.M Bags prices for single suitcases and 2, 3 and 5-piece sets, read live from the store, and what moves the price: pieces, size and material.",
  },
  summary: {
    ar: "الجدول هنا فيه أسعار M.M Bags الحالية لكل موديل، وبتتاخد من المتجر مباشرة، فهي أسعارنا احنا مش متوسط السوق كله. السعر بيفرق حسب عدد القطع والمقاس والخامة، والشحن بيتحسب لوحده وبنتفق عليه معاك عند تأكيد الطلب.",
    en: "The table here lists M.M Bags' current price for every model, read straight from the store, so these are our prices, not a market average. Price depends on the number of pieces, the size and the material; shipping is separate and agreed with you when we confirm the order.",
  },
  sections: [
    {
      id: "prices",
      title: { ar: "أسعار شنط السفر في M.M Bags دلوقتي", en: "M.M Bags suitcase prices right now" },
      blocks: [
        {
          kind: "p",
          text: {
            ar: "نفس السعر اللي هتلاقيه في صفحة المنتج وصفحة الدفع، بالجنيه المصري. لو الموديل بيتباع شنطة لوحدها وطقم، السعر بيبدأ من أصغر شنطة لحد أكبر طقم.",
            en: "The same price you'll see on the product page and at checkout, in Egyptian pounds. If a model is sold as a single case and as a set, the range runs from the smallest case to the biggest set.",
          },
        },
        { kind: "livePrices" },
        { kind: "cta", href: "/catalog/travel-bags", label: { ar: "شوف كل شنط السفر", en: "See all travel bags" } },
      ],
    },
    {
      id: "what-moves-the-price",
      title: { ar: "إيه اللي بيفرّق السعر؟", en: "What moves the price?" },
      blocks: [
        {
          kind: "list",
          items: [
            {
              ar: "عدد القطع: طقم 5 قطع أغلى من طقم 3 من نفس الموديل، والطقم أغلى من شنطة واحدة.",
              en: "Number of pieces: a 5-piece set costs more than a 3-piece set of the same model, and a set costs more than one case.",
            },
            {
              ar: "المقاس: في نفس الموديل، شنطة 30 بوصة أغلى من الـ 26، والـ 26 أغلى من الـ 22.",
              en: "Size: in the same model a 30-inch costs more than a 26, and a 26 more than a 22.",
            },
            {
              ar: "الخامة: البولي كربونيت غالبًا أعلى من الـ ABS، والألومنيوم الأعلى.",
              en: "Material: polycarbonate usually costs more than ABS, and aluminium is the most expensive.",
            },
            {
              ar: "اللون: في موديلات لون معين سعره مختلف شوية عن باقي الألوان.",
              en: "Colour: in some models one colour is priced a little differently from the rest.",
            },
            {
              ar: "التجهيزات: سوستة التوسيع والقفل الرقمي والعجل المزدوج بيفرقوا في السعر.",
              en: "Fittings: an expansion zip, a combination lock and double wheels add to the price.",
            },
          ],
        },
        {
          kind: "cta",
          href: "/guides/luggage-materials",
          label: { ar: "الفرق بين خامات شنط السفر", en: "Suitcase materials compared" },
        },
      ],
    },
    {
      id: "set-or-single",
      title: { ar: "طقم شنط سفر 3 قطع ولا شنطة واحدة؟", en: "A 3-piece set or a single case?" },
      blocks: [
        {
          kind: "p",
          text: {
            ar: "لو محتاج أكتر من مقاس، قارن سعر الطقم بمجموع أسعار القطع: في الموديلات اللي بنبيعها بالطريقتين، زي ميلانو 310، الطقم بيطلع أوفر من شراء نفس المقاسات واحدة واحدة. لو سفرك مرة في السنة لأسبوع، شنطة واحدة بالمقاس الصح تكفي.",
            en: "If you need more than one size, compare the set with the total of its pieces: in the models we sell both ways, such as the Milano 310, the set costs less than the same sizes bought one by one. If you travel once a year for a week, one case in the right size is enough.",
          },
        },
        {
          kind: "cta",
          href: "/guides/suitcase-weight-by-size",
          label: { ar: "كل مقاس بيشيل كام كيلو؟", en: "How many kilos does each size take?" },
        },
      ],
    },
    {
      id: "final-price",
      title: { ar: "السعر النهائي: الشحن والدفع", en: "The final price: shipping and payment" },
      blocks: [
        {
          kind: "list",
          items: [
            {
              ar: `أسعار الشحن بسيطة، وبنتفق على السعر معاك لما نكلمك نأكد الطلب، ومجاني للطلبات من ${freeFrom} ج.م. ${FAST_AREA_AR} بيوصلها في نفس اليوم من مركز التوزيع بتاعنا في القاهرة، وباقي المحافظات خلال يوم أو اتنين.`,
              en: `Shipping rates are low: we agree the price with you when we call to confirm the order, and it's free on orders from EGP ${freeFrom}. ${FAST_AREA_EN} get same-day delivery from our Cairo distribution centre, the rest of Egypt 1–2 days.`,
            },
            {
              ar: "الدفع عند الاستلام من غير أي رسوم تحصيل، أو ادفع بـ InstaPay.",
              en: "Cash on delivery with no collection fee, or pay with InstaPay.",
            },
            {
              ar: "كل شنطة عليها ضمان سنة ضد عيوب الصناعة، و14 يوم للإرجاع.",
              en: "Every suitcase has a one-year warranty against manufacturing defects and 14 days to return it.",
            },
          ],
        },
        {
          kind: "cta",
          href: "/shipping-policy",
          label: { ar: "سياسة الشحن ومواعيد التوصيل", en: "Shipping policy and delivery times" },
        },
      ],
    },
    {
      id: "compare",
      title: { ar: "إزاي تقارن الأسعار بين المحلات", en: "How to compare prices between shops" },
      blocks: [
        {
          kind: "list",
          items: [
            {
              ar: "قارن نفس المقاسات: طقم 20/24/28 مش زي طقم 22/26/30.",
              en: "Compare the same sizes: a 20/24/28 set isn't the same as a 22/26/30 set.",
            },
            {
              ar: "اسأل الطقم كام قطعة بالظبط، وهل القطع الصغيرة محسوبة في العدد.",
              en: "Ask exactly how many pieces are in the set, and whether small bags are counted.",
            },
            {
              ar: "احسب السعر بعد الشحن ورسوم الدفع عند الاستلام، مش سعر الإعلان بس.",
              en: "Compare the total after shipping and cash-on-delivery fees, not just the advertised price.",
            },
            {
              ar: "اسأل عن مدة الضمان والإرجاع ومين بيدفع شحن الإرجاع.",
              en: "Ask how long the warranty and return window are, and who pays for return shipping.",
            },
          ],
        },
      ],
    },
  ],
  faq: [
    {
      q: { ar: "شنطة السفر بكام في مصر؟", en: "How much does a suitcase cost in Egypt?" },
      a: {
        ar: "السعر بيفرق حسب المقاس وعدد القطع والخامة والمحل. أسعار M.M Bags الحالية لكل موديل في الجدول اللي في الصفحة دي، وبتتحدّث من المتجر مباشرة.",
        en: "It depends on the size, the number of pieces, the material and the shop. M.M Bags' current price for every model is in the table on this page, read live from the store.",
      },
    },
    {
      q: { ar: "طقم شنط سفر 3 قطع بكام؟", en: "How much is a 3-piece luggage set?" },
      a: {
        ar: "في الجدول، دوّر على الموديلات المكتوب قدامها «3 قطع». السعر بالظبط لكل لون وطقم موجود في صفحة الموديل.",
        en: "In the table, look for models marked \"3-piece set\". The exact price for each colour and set is on the model's page.",
      },
    },
    {
      q: { ar: "الشحن محسوب في السعر؟", en: "Is shipping included in the price?" },
      a: {
        ar: `لأ، الشحن بيتحسب لوحده، وبنتفق على سعره معاك لما نكلمك نأكد الطلب. أسعارنا بسيطة ومفيش رسوم تحصيل، والطلبات من ${freeFrom} ج.م شحنها مجاني.`,
        en: `No. Shipping is separate: we agree its price with you when we call to confirm the order. Our rates are low with no collection fee, and orders from EGP ${freeFrom} ship free.`,
      },
    },
    {
      q: { ar: "الأسعار دي بتتغير؟", en: "Do these prices change?" },
      a: {
        ar: "أيوه، الأسعار بتتغير من وقت للتاني. الجدول بيقرا السعر من المتجر كل ما الصفحة تتفتح، فاللي قدامك هو السعر الحالي.",
        en: "Yes, from time to time. The table reads the store's price every time the page opens, so what you see is the current one.",
      },
    },
  ],
  related: [
    { href: "/guides/bridal-luggage-set", label: { ar: "طقم شنط السفر للعروسة", en: "Bridal luggage set" } },
    { href: "/guides/luggage-size-guide", label: { ar: "دليل مقاسات شنط السفر", en: "Suitcase size guide" } },
    { href: "/guides/luggage-materials", label: { ar: "الفرق بين خامات شنط السفر", en: "Suitcase materials compared" } },
    { href: "/catalog/travel-sets", label: { ar: "أطقم شنط السفر", en: "Luggage sets" } },
  ],
};
