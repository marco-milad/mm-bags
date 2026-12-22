import {
  AIRLINE_MAX_BAG_KG,
  CHECKED_LINEAR_CM,
  COMMON_ALLOWANCE_KG,
  linearCm,
} from "@/lib/product/size-specs";
import { CHECKED_AIRLINES, CHECKED_ON, CHECKED_SOURCES } from "./checked-by-airline";
import { formatGuideDate } from "./format";
import { spec } from "./sizes";
import type { Cell, Guide } from "./types";

const s20 = spec(20);
const s24 = spec(24);
const s26 = spec(26);
const s28 = spec(28);
const s30 = spec(30);

const kg = (n: number): Cell => ({ ar: `${n} كيلو`, en: `${n} kg` });
const cm = (n: number): Cell => ({ ar: `${n} سم`, en: `${n} cm` });

export const umrahGulf: Guide = {
  slug: "umrah-gulf-luggage",
  published: "2026-12-14",
  updated: "2026-12-14",
  title: {
    ar: "وزن شنطة السفر للعمرة والخليج: كام كيلو مسموح وأنهي مقاس؟",
    en: "Luggage for Umrah and the Gulf: which size and how many kilos?",
  },
  description: {
    ar: "أنهي مقاس شنطة للعمرة (7–14 يوم) وللسفر للشغل في الخليج، والوزن المسموح على مصر للطيران والعربية للطيران والكويتية من مواقعهم الرسمية.",
    en: "Which suitcase size to take for Umrah (7–14 days) and for moving to the Gulf for work, with the checked allowance on EgyptAir, Air Arabia and Kuwait Airways from their own sites.",
  },
  summary: {
    ar: `للعمرة: شنطة ${s24.inches} بوصة لأسبوع (بتشيل لحد ${s24.maxKg} كيلو تقريبًا) أو ${s26.inches} بوصة لحد أسبوعين (لحد ${s26.maxKg} كيلو)، ومعاها شنطة كابينة ${s20.inches} بوصة. للسفر للشغل في الخليج: شنطتين ${s24.inches} و${s26.inches} أو ${s28.inches} أعملي من شنطة ${s30.inches} واحدة، لأن تذاكر كتير حدها ${COMMON_ALLOWANCE_KG} كيلو للشنطة، وأقصى وزن للشنطة الواحدة غالبًا ${AIRLINE_MAX_BAG_KG} كيلو. راجع تذكرتك قبل ما تختار.`,
    en: `For Umrah: a ${s24.inches}-inch case for a week (up to about ${s24.maxKg} kg) or a ${s26.inches}-inch for up to two weeks (up to ${s26.maxKg} kg), plus a ${s20.inches}-inch cabin case. For work in the Gulf: two cases, a ${s24.inches} and a ${s26.inches} or ${s28.inches}, are more practical than one ${s30.inches}-inch, because many tickets allow ${COMMON_ALLOWANCE_KG} kg per bag and a single bag is usually capped at ${AIRLINE_MAX_BAG_KG} kg. Check your ticket before you choose.`,
  },
  sections: [
    {
      id: "umrah",
      title: { ar: "شنطة العمرة: أنهي مقاس لـ 7–14 يوم؟", en: "Umrah: which size for 7–14 days?" },
      blocks: [
        {
          kind: "list",
          items: [
            {
              ar: `أسبوع: شنطة ${s24.inches} بوصة (لحد ${s24.maxKg} كيلو تقريبًا) تكفي لو هدومك خفيفة.`,
              en: `One week: a ${s24.inches}-inch case (up to about ${s24.maxKg} kg) is enough if you pack light.`,
            },
            {
              ar: `10 أيام لأسبوعين: ${s26.inches} بوصة، أو ${s28.inches} لو شخصين حاجتهم في شنطة واحدة وتذكرتكم تسمح بالوزن.`,
              en: `10 days to two weeks: ${s26.inches} inch, or ${s28.inches} if two people share one case and your tickets allow the weight.`,
            },
            {
              ar: "روح والشنطة فيها مكان فاضي، عشان الهدايا والتمر وانت راجع.",
              en: "Leave with some empty space, for the gifts and dates you'll bring back.",
            },
            {
              ar: "حط لبس الإحرام والأدوية والورق في شنطة الكابينة، مش في الشنطة اللي هتتشحن.",
              en: "Keep your ihram clothes, medicine and documents in the cabin bag, not the checked one.",
            },
            {
              ar: "علّم الشنطة بشريطة أو اختار لون واضح، لأن شنط المجموعة الواحدة بتبقى شبه بعض على السير.",
              en: "Tie a ribbon on the case or pick a distinctive colour: a group's bags look alike on the belt.",
            },
            {
              ar: "لو مسافر مع شركة سياحة اسألهم عن الوزن المكتوب في التذكرة. ولو السفر بري أو بالعبّارة، اسأل شركة النقل عن المسموح.",
              en: "Travelling with a tour company? Ask what weight is on the ticket. Going by land or ferry? Ask the operator what they allow.",
            },
          ],
        },
        {
          kind: "cta",
          href: "/guides/hard-vs-soft-luggage",
          label: { ar: "هارد ولا سوفت للهدايا؟", en: "Hard-shell or soft for gifts?" },
        },
      ],
    },
    {
      id: "gulf",
      title: { ar: "شنط السفر للشغل في الخليج", en: "Moving to the Gulf for work" },
      blocks: [
        {
          kind: "p",
          text: {
            ar: `بلاش شنطة واحدة كبيرة لكل حاجتك. شنطة ${s30.inches} بوصة ممكن تشيل لحد ${s30.maxKg} كيلو تقريبًا، بس في المطار مش هتعدي بأكتر من ${AIRLINE_MAX_BAG_KG}، ومجموع أبعادها حوالي ${linearCm(s30)} سم والحد الشائع ${CHECKED_LINEAR_CM} سم. شنطتين ${s24.inches} و${s28.inches} بيشيلوا لحد ${s24.maxKg + s28.maxKg} كيلو مع بعض، والوزن بيتوزع عليهم.`,
            en: `Don't put everything in one huge case. A ${s30.inches}-inch can take up to about ${s30.maxKg} kg, but the airport won't accept more than ${AIRLINE_MAX_BAG_KG}, and its total size is about ${linearCm(s30)} cm against the usual ${CHECKED_LINEAR_CM} cm limit. A ${s24.inches} and a ${s28.inches} take up to ${s24.maxKg + s28.maxKg} kg between them, and you can split the weight.`,
          },
        },
        {
          kind: "table",
          caption: { ar: "اختار المقاس حسب المسموح في تذكرتك", en: "Choose the size by your ticket's allowance" },
          head: [
            { ar: "المسموح في التذكرة", en: "Ticket allows" },
            { ar: "المقاس المناسب", en: "Size that fits" },
            { ar: "ليه", en: "Why" },
          ],
          rows: [
            [
              { ar: "شنطة كابينة بس", en: "Cabin bag only" },
              { ar: `${s20.inches} بوصة`, en: `${s20.inches}"` },
              { ar: "ده مقاس الكابينة، وراجع حد شركتك", en: "It's the cabin size; check your airline's limit" },
            ],
            [
              { ar: `شنطة ${COMMON_ALLOWANCE_KG} كيلو`, en: `One ${COMMON_ALLOWANCE_KG} kg bag` },
              { ar: `${s24.inches} بوصة`, en: `${s24.inches}"` },
              {
                ar: `لحد ${s24.maxKg} كيلو حاجات، والباقي لوزن الشنطة`,
                en: `Up to ${s24.maxKg} kg of things, the rest for the case`,
              },
            ],
            [
              { ar: `شنطتين، كل واحدة ${COMMON_ALLOWANCE_KG} كيلو`, en: `Two ${COMMON_ALLOWANCE_KG} kg bags` },
              { ar: `${s24.inches} + ${s26.inches} بوصة`, en: `${s24.inches}" + ${s26.inches}"` },
              {
                ar: `التقيل في الـ ${s24.inches}، والهدوم في الـ ${s26.inches}`,
                en: `Heavy things in the ${s24.inches}, clothes in the ${s26.inches}`,
              },
            ],
            [
              { ar: "30 كيلو على شنطتين", en: "30 kg over two bags" },
              { ar: `${s24.inches} + ${s20.inches} بوصة`, en: `${s24.inches}" + ${s20.inches}"` },
              { ar: "وزن الشنطتين الفاضيين محسوب من الـ 30", en: "Both empty cases count towards the 30" },
            ],
            [
              { ar: `شنطة ${AIRLINE_MAX_BAG_KG} كيلو`, en: `One ${AIRLINE_MAX_BAG_KG} kg bag` },
              { ar: `${s28.inches} بوصة`, en: `${s28.inches}"` },
              {
                ar: `مجموع أبعادها حوالي ${linearCm(s28)} سم، جوه حد ${CHECKED_LINEAR_CM}`,
                en: `About ${linearCm(s28)} cm in total, within the ${CHECKED_LINEAR_CM} limit`,
              },
            ],
          ],
          note: {
            ar: "ترشيحنا على أساس حمولة كل مقاس. الأوزان تقريبية، والمطار بيوزن الشنطة باللي فيها.",
            en: "Our suggestions, based on what each size takes. Weights are approximate, and the airport weighs the case with its contents.",
          },
        },
        {
          kind: "cta",
          href: "/catalog/two-piece-sets",
          label: { ar: "شوف أطقم القطعتين", en: "See two-piece sets" },
        },
      ],
    },
    {
      id: "airlines",
      title: { ar: "الوزن المسموح على كل شركة طيران", en: "Checked allowance by airline" },
      blocks: [
        {
          kind: "table",
          caption: { ar: "الشنطة المشحونة في الدرجة الاقتصادية", en: "Economy checked baggage" },
          head: [
            { ar: "الشركة", en: "Airline" },
            { ar: "المسموح", en: "Allowance" },
            { ar: "أقصى وزن للشنطة", en: "Max per bag" },
            { ar: "أقصى مجموع أبعاد", en: "Max total size" },
          ],
          rows: CHECKED_AIRLINES.map((a) => [a.name, a.allowance, kg(a.maxBagKg), cm(a.maxLinearCm)]),
          note: {
            ar: `قريناها على موقع كل شركة يوم ${formatGuideDate(CHECKED_ON, "ar")}. في الجدول بس الشركات اللي قدرنا نفتح صفحتها الرسمية. لو شركتك مش موجودة أو تذكرتك على رحلة مشتركة، راجع تذكرتك أو اسأل الشركة: المسموح بيتغير حسب نوع التذكرة والخط.`,
            en: `Read on each airline's own site on ${formatGuideDate(CHECKED_ON, "en")}. Only airlines whose official page we could open are listed. If yours isn't here, or you're on a codeshare flight, check your ticket or ask the airline: allowances change with fare and route.`,
          },
        },
        {
          kind: "cta",
          href: "/guides/suitcase-weight-by-size",
          label: { ar: "كل مقاس شنطة بيشيل كام كيلو؟", en: "How many kilos does each size take?" },
        },
      ],
    },
    {
      id: "zamzam",
      title: { ar: "مية زمزم في الشنطة", en: "Zamzam water" },
      blocks: [
        {
          kind: "p",
          text: {
            ar: "العربية للطيران بتسمح للراجع من السعودية بعبوة زمزم واحدة 5 لتر مجانًا مع الشنط المشحونة، بشرط تكون من منافذ البيع المعتمدة في مطارات السعودية وفي عبوة مقفولة مخصصة للطيران. باقي الشركات ليها قواعدها، فاسأل شركتك قبل ما تحط المية في الشنطة.",
            en: "Air Arabia lets passengers leaving Saudi Arabia check in one 5-litre bottle of Zamzam water free of charge, if it's bought from the authorised outlets at Saudi airports and sealed in packaging made for air transport. Other airlines have their own rules, so ask yours before packing water in your case.",
          },
        },
      ],
    },
  ],
  faq: [
    {
      q: { ar: "أنهي مقاس شنطة مناسب للعمرة؟", en: "What size suitcase is best for Umrah?" },
      a: {
        ar: `${s26.inches} بوصة لـ 10 أيام لأسبوعين، و${s24.inches} لأسبوع، ومعاها شنطة كابينة ${s20.inches} بوصة للإحرام والأدوية والورق. وخلي وزنها في حدود تذكرتك.`,
        en: `A ${s26.inches}-inch for 10 days to two weeks or a ${s24.inches}-inch for one week, plus a ${s20.inches}-inch cabin case for ihram, medicine and documents. Keep the weight within your ticket's allowance.`,
      },
    },
    {
      q: { ar: "وزن الشنطة المسموح على مصر للطيران كام؟", en: "What is EgyptAir's checked baggage allowance?" },
      a: {
        ar: `في الدرجة الاقتصادية ${COMMON_ALLOWANCE_KG} كيلو للشنطة، ومجموع أبعادها لحد ${CHECKED_LINEAR_CM} سم. عدد الشنط على الخطوط الدولية حسب تذكرتك، والشنطة الأتقل من ${AIRLINE_MAX_BAG_KG} كيلو ما بتتقبلش.`,
        en: `In economy, ${COMMON_ALLOWANCE_KG} kg per bag and up to ${CHECKED_LINEAR_CM} cm in total size. How many bags you get on international routes depends on your fare, and bags over ${AIRLINE_MAX_BAG_KG} kg aren't accepted.`,
      },
    },
    {
      q: { ar: "شنطة واحدة كبيرة ولا شنطتين للخليج؟", en: "One big suitcase or two for the Gulf?" },
      a: {
        ar: `شنطتين. الشنطة الواحدة غالبًا مش هتعدي بأكتر من ${AIRLINE_MAX_BAG_KG} كيلو مهما كبرت، وشنطتين ${s24.inches} و${s28.inches} بيوزعوا الوزن ويسهلوا الشيل. بس اتأكد إن تذكرتك بتسمح بشنطتين.`,
        en: `Two. However big it is, a single bag usually can't weigh more than ${AIRLINE_MAX_BAG_KG} kg, while a ${s24.inches} and a ${s28.inches} split the weight and are easier to lift. Just make sure your ticket allows two bags.`,
      },
    },
    {
      q: { ar: "أقدر آخد شنطة 30 بوصة وأنا مسافر السعودية؟", en: "Can I take a 30-inch suitcase to Saudi Arabia?" },
      a: {
        ar: `راجع شركتك الأول. مجموع أبعادها حوالي ${linearCm(s30)} سم، وحد مصر للطيران والعربية للطيران ${CHECKED_LINEAR_CM} سم، فممكن تتحسب مقاس زيادة. الـ ${s28.inches} بوصة (حوالي ${linearCm(s28)} سم) أضمن.`,
        en: `Check with your airline first. Its total size is about ${linearCm(s30)} cm, while EgyptAir and Air Arabia cap bags at ${CHECKED_LINEAR_CM} cm, so it may count as oversize. A ${s28.inches}-inch (about ${linearCm(s28)} cm) is the safer choice.`,
      },
    },
  ],
  sources: [...CHECKED_SOURCES],
  related: [
    { href: "/guides/suitcase-weight-by-size", label: { ar: "شنطة السفر بتشيل كام كيلو؟", en: "How many kilos does a suitcase hold?" } },
    { href: "/guides/cabin-bag-size-by-airline", label: { ar: "مقاس ووزن شنطة الكابينة", en: "Cabin bag size and weight" } },
    { href: "/guides/hard-vs-soft-luggage", label: { ar: "شنطة هارد ولا سوفت؟", en: "Hard-shell or soft luggage?" } },
    { href: "/catalog/travel-sets", label: { ar: "أطقم شنط السفر", en: "Luggage sets" } },
  ],
};
