import {
  CHECKED_LINEAR_CM,
  dimsText,
  linearCm,
  sizeSpec,
  type LuggageInches,
  type SizeSpec,
} from "@/lib/product/size-specs";

export type TripLength = "1-3days" | "4-7days" | "1-2weeks" | "2weeks+";
export type TripType = "business" | "family" | "weekend";
export type PackingStyle = "light" | "heavy";

export type RecommendedSize = "20\"" | "24\"" | "28\"" | "set-3piece";

export type SizeRecommendation = {
  size: RecommendedSize;
  label_ar: string;
  label_en: string;
  reason_ar: string;
  reason_en: string;
  /** Centimetres and kilos, plus the closest size in the 22/26/30" models. */
  facts_ar: string;
  facts_en: string;
  // Query string for /[locale]/catalog
  filter: string;
  /** The closest 22/26/30" size, which most Milano models come in. */
  alt: { inches: LuggageInches; filter: string } | null;
};

const spec = (inches: LuggageInches): SizeSpec => sizeSpec(inches)!;

/** 20 → 22, 24 → 26, 28 → 30: the two size families we stock. */
const CLOSEST: Record<"20\"" | "24\"" | "28\"", [LuggageInches, LuggageInches]> = {
  "20\"": [20, 22],
  "24\"": [24, 26],
  "28\"": [28, 30],
};

type Facts = Pick<SizeRecommendation, "facts_ar" | "facts_en" | "alt">;

function sizeFacts(size: RecommendedSize): Facts {
  if (size === "set-3piece") {
    const kg = (list: LuggageInches[], and: string) => list.map((i) => spec(i).maxKg).join(and);
    const a: LuggageInches[] = [20, 24, 28];
    const b: LuggageInches[] = [22, 26, 30];
    return {
      facts_ar: `بييجي ${a.join(" + ")} بوصة (بتشيل لحد ${kg(a, " و")} كيلو تقريبًا)، أو ${b.join(" + ")} بوصة في أغلب موديلات ميلانو (لحد ${kg(b, " و")} كيلو تقريبًا).`,
      facts_en: `Comes as ${a.join(" + ")} inch (up to about ${kg(a, ", ")} kg), or ${b.join(" + ")} inch in most Milano models (up to about ${kg(b, ", ")} kg).`,
      alt: null,
    };
  }
  const [mainInches, closeInches] = CLOSEST[size];
  const main = spec(mainInches);
  const close = spec(closeInches);
  // What the next size up means at the airport.
  const noteAr =
    close.inches === 22
      ? " غالبًا أطول من حد الكابينة، فهتتشحن."
      : linearCm(close) > CHECKED_LINEAR_CM
        ? ` مجموع أبعادها فوق ${CHECKED_LINEAR_CM} سم، فراجع شركة الطيران.`
        : "";
  const noteEn =
    close.inches === 22
      ? " It is usually over cabin limits, so expect to check it in."
      : linearCm(close) > CHECKED_LINEAR_CM
        ? ` It adds up to more than ${CHECKED_LINEAR_CM} cm, so check with your airline.`
        : "";
  return {
    facts_ar: `حوالي ${dimsText(main)} سم بالعجل، وبتشيل لحد ${main.maxKg} كيلو تقريبًا. أغلب موديلات ميلانو أقرب مقاس فيها ${close.inches} بوصة: حوالي ${dimsText(close)} سم، ولحد ${close.maxKg} كيلو تقريبًا.${noteAr}`,
    facts_en: `About ${dimsText(main)} cm including wheels, packs up to about ${main.maxKg} kg. In most Milano models the closest size is ${close.inches}-inch: about ${dimsText(close)} cm, up to about ${close.maxKg} kg.${noteEn}`,
    alt: { inches: closeInches, filter: `?size=${closeInches}` },
  };
}

export function recommendSize(
  tripLength: TripLength,
  tripType: TripType,
  packingStyle: PackingStyle,
): SizeRecommendation {
  const pick = pickSize(tripLength, tripType, packingStyle);
  return { ...pick, ...sizeFacts(pick.size) };
}

function pickSize(
  tripLength: TripLength,
  tripType: TripType,
  packingStyle: PackingStyle,
): Omit<SizeRecommendation, keyof Facts> {
  if (tripLength === "1-3days" && packingStyle === "light") {
    return {
      size: "20\"",
      label_ar: "الشنطة الصغيرة (20\")",
      label_en: "Cabin 20\"",
      reason_ar: "مثالية للرحلات القصيرة وحجم الكابين.",
      reason_en: "Perfect for short trips and carry-on size.",
      filter: "?size=20",
    };
  }

  if (tripLength === "4-7days" && packingStyle === "light") {
    return {
      size: "24\"",
      label_ar: "الشنطة الوسط (24\")",
      label_en: "Medium 24\"",
      reason_ar: "مساحة كافية لأسبوع كامل بدون ضغط زيادة.",
      reason_en: "Enough room for a full week without overpacking.",
      filter: "?size=24",
    };
  }

  if (tripLength === "4-7days" && packingStyle === "heavy") {
    return {
      size: "28\"",
      label_ar: "الشنطة الكبيرة (28\")",
      label_en: "Large 28\"",
      reason_ar: "مساحة واسعة لكل حاجاتك مهما كانت.",
      reason_en: "Spacious enough for everything you need.",
      filter: "?size=28",
    };
  }

  if (tripLength === "1-2weeks" || tripType === "family") {
    return {
      size: "set-3piece",
      label_ar: "طقم 3 قطع",
      label_en: "3-Piece Set",
      reason_ar: "الحل الأمثل للعائلات والرحلات الطويلة.",
      reason_en: "The right call for families and long trips.",
      filter: "?type=set",
    };
  }

  if (tripLength === "2weeks+") {
    return {
      size: "set-3piece",
      label_ar: "طقم 3 قطع",
      label_en: "3-Piece Set",
      reason_ar: "لرحلات أكتر من أسبوعين، الطقم الكامل ضروري.",
      reason_en: "For trips longer than 2 weeks, the full set is essential.",
      filter: "?type=set",
    };
  }

  return {
    size: "24\"",
    label_ar: "الشنطة الوسط (24\")",
    label_en: "Medium 24\"",
    reason_ar: "الاختيار الأكثر توازناً للسفر اليومي.",
    reason_en: "The most balanced choice for everyday travel.",
    filter: "?size=24",
  };
}
