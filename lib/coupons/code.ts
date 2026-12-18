/**
 * Coupons — pure helpers (no I/O), shared by checkout, the admin and tests.
 * Two kinds, both personal, single-use and time-limited:
 *   - newsletter: one per approved subscriber (0029);
 *   - first order: the shopper asks for it with their mobile, the owner
 *     approves the request, and it only works for that number's first order
 *     (0033).
 * The server is the only authority on whether a code is usable
 * (lib/coupons/server.ts).
 */
import { HUMAN_CHECK_FAILED } from "@/lib/security/turnstile-core";
import type { CouponRequestStatus } from "@/lib/supabase/types";

/** No 0/O, 1/I: codes get read out over the phone and typed on mobiles. */
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const BODY_LENGTH = 6;
const CODE_RE = new RegExp(`^MM-[${ALPHABET}]{${BODY_LENGTH}}$`);

/** The newsletter offer: 10% off the products on the first order. */
export const SUBSCRIBER_PERCENT_OFF = 10;
export const COUPON_VALID_DAYS = 60;
/** The first-order offer: requested with a mobile number (owner, 2026-12-14). */
export const FIRST_ORDER_PERCENT_OFF = 10;
/** Counted from the owner's approval. */
export const FIRST_ORDER_VALID_DAYS = 14;
/**
 * Codes the owner makes from the dashboard (owner, 2026-12-18): his
 * percentage and validity, still one per number and first order only.
 * Capped at 50% so a slip of the finger can't give the products away.
 */
export const MANUAL_PERCENT_MIN = 1;
export const MANUAL_PERCENT_MAX = 50;
export const MANUAL_DAYS_MIN = 1;
export const MANUAL_DAYS_MAX = 60;
/** How soon the shopper is told to expect an answer on WhatsApp. */
export const COUPON_REPLY_HOURS = 24;
/** Codes are short; anything longer than this is not a code. */
export const COUPON_INPUT_MAX = 20;

/** "MM-" + 6 random characters (32^6 ≈ 1.07 billion combinations). */
export function generateCouponCode(
  randomBytes: (n: number) => Uint8Array = (n) => crypto.getRandomValues(new Uint8Array(n)),
): string {
  // 256 is a multiple of 32, so `byte % 32` has no modulo bias.
  const bytes = randomBytes(BODY_LENGTH);
  let body = "";
  for (let i = 0; i < BODY_LENGTH; i++) body += ALPHABET[bytes[i] % ALPHABET.length];
  return `MM-${body}`;
}

/**
 * Canonical form of what a shopper typed, or null if it can't be a code.
 * Forgiving: lower case, spaces, a missing or extra dash ("mm abc234",
 * "MMABC234", "mm–abc234") all become "MM-ABC234".
 */
export function normalizeCouponCode(raw: unknown): string | null {
  if (typeof raw !== "string" || raw.length > COUPON_INPUT_MAX) return null;
  const compact = raw.toUpperCase().replace(/[\s\-–—_]/g, "");
  if (!compact.startsWith("MM")) return null;
  const code = `MM-${compact.slice(2)}`;
  return CODE_RE.test(code) ? code : null;
}

/** Discount in whole pounds on the products subtotal, never more than it. */
export function couponDiscount(subtotal: number, percentOff: number): number {
  if (!(subtotal > 0) || !(percentOff > 0)) return 0;
  const pct = Math.min(percentOff, 100);
  return Math.min(subtotal, Math.round((subtotal * pct) / 100));
}

/** Expiry for a code issued at `from`. */
export function couponExpiry(from: Date = new Date(), days: number = COUPON_VALID_DAYS): Date {
  return new Date(from.getTime() + days * 24 * 60 * 60 * 1000);
}

/** "27 ديسمبر 2026" / "27 December 2026", as the date reads in Cairo. */
export function couponDateText(iso: string, isAr: boolean): string {
  return new Intl.DateTimeFormat(isAr ? "ar-EG-u-nu-latn" : "en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Africa/Cairo",
  }).format(new Date(iso));
}

// ─── Mobile numbers (first-order codes) ──────────────────────────────────

/** 01x…, 201x…, 00201x…, and the common "+20 01x…" slip. */
const MOBILE_RE = /^(?:(?:00)?200?|0)(1[0125]\d{8})$/;

/**
 * An Egyptian mobile as "01xxxxxxxxx", or null. Forgives spaces, dashes,
 * +20 / 0020, Arabic digits, and the invisible direction marks that come
 * along when a number is copied out of an Arabic app.
 */
export function normalizeMobile(raw: unknown): string | null {
  if (typeof raw !== "string" || raw.length > 40) return null;
  const compact = raw
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/[\s\-–—().+؜‎‏‪-‮⁦-⁩]/g, "");
  const m = MOBILE_RE.exec(compact);
  return m ? `0${m[1]}` : null;
}

/** What `coupons.phone` holds: the last 10 digits (normalizePhone's form). */
export function couponPhoneKey(raw: unknown): string | null {
  return normalizeMobile(raw)?.slice(1) ?? null;
}

// ─── Is this code usable? ────────────────────────────────────────────────

/** The columns the decisions need. `phone` doesn't exist before 0033. */
export type CouponFacts = {
  used_at: string | null;
  expires_at: string | null;
  /** Set only on first-order codes. */
  phone?: string | null;
};

export type CouponStatus = "unused" | "used" | "expired";

export function couponStatus(
  c: Pick<CouponFacts, "used_at" | "expires_at">,
  now: number = Date.now(),
): CouponStatus {
  if (c.used_at) return "used";
  return c.expires_at && Date.parse(c.expires_at) <= now ? "expired" : "unused";
}

export type CouponRejection = "invalid" | "used" | "expired" | "wrong_phone" | "not_first_order";

/**
 * Why this coupon can't be used for an order from `phone`, or null if it can.
 * Both offers are for a first order (owner, 2026-12-14), so a number that
 * has ordered before is refused either way; that also stops one person
 * stacking the newsletter code and the first-order code over two orders.
 * A first-order code must also come with its own number: checked without a
 * (valid) phone it is refused, never waved through.
 */
export function couponRejection(
  c: CouponFacts,
  order: { phone?: string | null; hasOrdered: boolean },
  now: number = Date.now(),
): CouponRejection | null {
  const status = couponStatus(c, now);
  if (status !== "unused") return status;
  if (c.phone && couponPhoneKey(order.phone) !== c.phone) return "wrong_phone";
  return order.hasOrdered ? "not_first_order" : null;
}

/** Shopper-facing reason a code was refused. */
export function couponRejectionText(reason: CouponRejection | "rate_limited", isAr: boolean): string {
  switch (reason) {
    case "used":
      return isAr ? "الكود ده اتستخدم قبل كده." : "This code has already been used.";
    case "expired":
      return isAr ? "الكود ده انتهت صلاحيته." : "This code has expired.";
    case "wrong_phone":
      return isAr
        ? "الكود ده مربوط برقم موبايل تاني. اكتب في بيانات الشحن نفس الرقم اللي أخدت بيه الكود."
        : "This code is tied to another mobile number. In shipping details, enter the number you got the code with.";
    case "not_first_order":
      return isAr
        ? "الكود ده لأول طلب بس، والرقم ده طلب من عندنا قبل كده."
        : "This code is for a first order only, and this number has ordered from us before.";
    case "rate_limited":
      return isAr
        ? "محاولات كتير في وقت قصير. استنى شوية وجرّب تاني."
        : "Too many attempts in a short time. Please wait a bit and try again.";
    default:
      return isAr ? "الكود ده مش صحيح." : "This code isn't valid.";
  }
}

// ─── First-order requests ────────────────────────────────────────────────

/** Where a request stands, for the dashboard and for the same number asking again. */
export type CouponRequestState = "pending" | "ready" | "used" | "expired" | "rejected";

export function couponRequestState(
  r: {
    status: CouponRequestStatus;
    coupon: Pick<CouponFacts, "used_at" | "expires_at"> | null;
  },
  now: number = Date.now(),
): CouponRequestState {
  if (r.status !== "approved") return r.status;
  // Approved, but its code was deleted: they can ask again, as if it expired.
  const status = r.coupon ? couponStatus(r.coupon, now) : "expired";
  return status === "unused" ? "ready" : status;
}

/** Is the "I already asked" time this browser stored (ISO) still worth showing? */
export function isRecentRequest(storedAt: string | null, now: number = Date.now()): boolean {
  const age = now - Date.parse(storedAt ?? "");
  return age >= 0 && age < FIRST_ORDER_VALID_DAYS * 24 * 60 * 60 * 1000;
}

/**
 * What approving does when `existing` is that number's code (or null). One
 * code per number, ever: an unused one is kept, an expired one is renewed in
 * place, and a used one is final.
 */
export function firstOrderStep(
  existing: CouponFacts | null,
  now: number = Date.now(),
): "create" | "reuse" | "renew" | "used" {
  if (!existing) return "create";
  const status = couponStatus(existing, now);
  if (status === "used") return "used";
  return status === "expired" ? "renew" : "reuse";
}

export type ManualCouponInput = {
  phone: unknown;
  percent: unknown;
  days: unknown;
  locale: unknown;
};

export type ManualCouponTerms = {
  /** Last 10 digits, what coupons.phone holds. */
  phoneKey: string;
  percentOff: number;
  validDays: number;
  locale: "ar" | "en";
};

/** Whole numbers only, from a form field or a number. */
function wholeNumber(raw: unknown): number | null {
  const s = typeof raw === "number" ? String(raw) : typeof raw === "string" ? raw.trim() : "";
  const latin = s.replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660));
  return /^\d{1,3}$/.test(latin) ? Number(latin) : null;
}

/** Checks what the owner typed into the "new coupon" form. */
export function parseManualCoupon(
  input: ManualCouponInput,
): { ok: true; terms: ManualCouponTerms } | { ok: false; reason: "invalid_phone" | "invalid_percent" | "invalid_days" } {
  const phoneKey = couponPhoneKey(input.phone);
  if (!phoneKey) return { ok: false, reason: "invalid_phone" };
  const percentOff = wholeNumber(input.percent);
  if (percentOff === null || percentOff < MANUAL_PERCENT_MIN || percentOff > MANUAL_PERCENT_MAX) {
    return { ok: false, reason: "invalid_percent" };
  }
  const validDays = wholeNumber(input.days);
  if (validDays === null || validDays < MANUAL_DAYS_MIN || validDays > MANUAL_DAYS_MAX) {
    return { ok: false, reason: "invalid_days" };
  }
  return { ok: true, terms: { phoneKey, percentOff, validDays, locale: input.locale === "en" ? "en" : "ar" } };
}

export type FirstOrderRefusal =
  | "invalid_phone"
  | "not_first_order"
  | "used"
  | "rejected"
  | "rate_limited"
  | "human_check"
  /** Database trouble, or migration 0033 not applied yet. */
  | "unavailable";

/** Shopper-facing reason a first-order request was refused. */
export function firstOrderRefusalText(reason: FirstOrderRefusal, isAr: boolean): string {
  switch (reason) {
    case "invalid_phone":
      return isAr
        ? "رقم موبايل غير صحيح. لازم يكون 11 رقم ويبدأ بـ 010 / 011 / 012 / 015"
        : "Invalid mobile number. It should be 11 digits starting with 010 / 011 / 012 / 015";
    case "not_first_order":
      return isAr
        ? "الخصم ده لأول طلب بس، والرقم ده طلب من عندنا قبل كده."
        : "This offer is for a first order only, and this number has ordered from us before.";
    case "used":
      return isAr
        ? "الرقم ده أخد الكود واستخدمه قبل كده."
        : "This number has already used its code.";
    case "rejected":
      return isAr
        ? "مش هنقدر نطلّع الخصم للرقم ده. لو محتاج مساعدة كلّمنا على واتساب."
        : "We can't offer this discount to this number. If you need help, message us on WhatsApp.";
    case "rate_limited":
      return couponRejectionText("rate_limited", isAr);
    case "human_check":
      return isAr ? HUMAN_CHECK_FAILED.ar : HUMAN_CHECK_FAILED.en;
    default:
      return isAr
        ? "مش قادرين نستقبل طلبك دلوقتي. جرّب تاني بعد شوية."
        : "We can't take your request right now. Please try again in a little while.";
  }
}
