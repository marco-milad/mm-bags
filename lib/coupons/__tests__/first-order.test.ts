import { describe, expect, it } from "vitest";
import {
  FIRST_ORDER_VALID_DAYS,
  couponDateText,
  couponExpiry,
  couponPhoneKey,
  couponRejection,
  couponRejectionText,
  couponRequestState,
  couponStatus,
  firstOrderRefusalText,
  firstOrderStep,
  isRecentRequest,
  normalizeMobile,
  type CouponRejection,
  type FirstOrderRefusal,
} from "@/lib/coupons/code";
import { LIMITS, normalizePhone } from "@/lib/security/limits";

const NOW = Date.parse("2026-12-13T10:00:00Z");
const LATER = "2026-12-27T10:00:00Z";
const EARLIER = "2026-12-01T10:00:00Z";

const firstOrder = { used_at: null, expires_at: LATER, phone: "1012345678" };
const newsletter = { used_at: null, expires_at: LATER, phone: null };

describe("normalizeMobile", () => {
  it("accepts the ways people write an Egyptian mobile", () => {
    for (const raw of [
      "01012345678",
      " 010 1234 5678 ",
      "010-1234-5678",
      "+201012345678",
      "+20 10 1234 5678",
      "00201012345678",
      "201012345678",
      "+2001012345678", // country code AND the leading zero
      "٠١٠١٢٣٤٥٦٧٨",
      "۰۱۰۱۲۳۴۵۶۷۸",
      "+٢٠ ١٠ ١٢٣٤ ٥٦٧٨",
      "‪01012345678‬", // copied with direction marks
    ]) {
      expect(normalizeMobile(raw), raw).toBe("01012345678");
    }
  });

  it("rejects anything else", () => {
    for (const raw of [
      "", "0101234567", "010123456789", "01312345678", "0223456789", "1012345678",
      "+9661012345678", "01012345678x", "name", "0".repeat(41), null, undefined, 1012345678,
    ]) {
      expect(normalizeMobile(raw), String(raw)).toBeNull();
    }
  });
});

describe("couponPhoneKey", () => {
  it("is the same 10 digits the database and the rate limiter use", () => {
    expect(couponPhoneKey("+20 101 234 5678")).toBe("1012345678");
    expect(couponPhoneKey("01012345678")).toBe(normalizePhone("01012345678"));
    expect(couponPhoneKey("01012345678")).toMatch(/^1[0125][0-9]{8}$/); // coupons_phone_check
    expect(couponPhoneKey("hello")).toBeNull();
  });
});

describe("couponStatus", () => {
  it("used wins over expired; no expiry never expires", () => {
    expect(couponStatus({ used_at: EARLIER, expires_at: EARLIER }, NOW)).toBe("used");
    expect(couponStatus({ used_at: null, expires_at: EARLIER }, NOW)).toBe("expired");
    expect(couponStatus({ used_at: null, expires_at: new Date(NOW).toISOString() }, NOW)).toBe("expired");
    expect(couponStatus({ used_at: null, expires_at: LATER }, NOW)).toBe("unused");
    expect(couponStatus({ used_at: null, expires_at: null }, NOW)).toBe("unused");
  });
});

describe("couponRejection", () => {
  it("accepts a first-order code for its own number, however it's written", () => {
    for (const phone of ["01012345678", "+201012345678", "٠١٠١٢٣٤٥٦٧٨"]) {
      expect(couponRejection(firstOrder, { phone, hasOrdered: false }, NOW)).toBeNull();
    }
  });

  it("refuses another number, or no number at all", () => {
    for (const phone of ["01112345678", "", null, undefined, "junk"]) {
      expect(couponRejection(firstOrder, { phone, hasOrdered: false }, NOW)).toBe("wrong_phone");
    }
  });

  it("refuses a number that has already ordered", () => {
    expect(couponRejection(firstOrder, { phone: "01012345678", hasOrdered: true }, NOW)).toBe("not_first_order");
  });

  it("reports used and expired first", () => {
    const order = { phone: "01112345678", hasOrdered: true };
    expect(couponRejection({ ...firstOrder, used_at: EARLIER }, order, NOW)).toBe("used");
    expect(couponRejection({ ...firstOrder, expires_at: EARLIER }, order, NOW)).toBe("expired");
  });

  it("newsletter codes take any phone, but only for a first order", () => {
    expect(couponRejection(newsletter, { phone: "01112345678", hasOrdered: false }, NOW)).toBeNull();
    expect(couponRejection(newsletter, { hasOrdered: false }, NOW)).toBeNull();
    // Already ordered, e.g. with the first-order code: no second discount.
    expect(couponRejection(newsletter, { phone: "01112345678", hasOrdered: true }, NOW)).toBe("not_first_order");
    // Before migration 0033 the row has no `phone` key at all.
    expect(couponRejection({ used_at: null, expires_at: LATER }, { hasOrdered: false }, NOW)).toBeNull();
    expect(couponRejection({ ...newsletter, used_at: EARLIER }, { hasOrdered: false }, NOW)).toBe("used");
  });
});

describe("couponRequestState", () => {
  it("follows the owner's decision, then the code", () => {
    const unused = { used_at: null, expires_at: LATER };
    expect(couponRequestState({ status: "pending", coupon: null }, NOW)).toBe("pending");
    expect(couponRequestState({ status: "rejected", coupon: null }, NOW)).toBe("rejected");
    expect(couponRequestState({ status: "approved", coupon: unused }, NOW)).toBe("ready");
    expect(couponRequestState({ status: "approved", coupon: { ...unused, used_at: EARLIER } }, NOW)).toBe("used");
    expect(couponRequestState({ status: "approved", coupon: { ...unused, expires_at: EARLIER } }, NOW)).toBe("expired");
  });

  it("asked again after the code ran out: waiting, whatever the old code says", () => {
    const old = { used_at: null, expires_at: EARLIER };
    expect(couponRequestState({ status: "pending", coupon: old }, NOW)).toBe("pending");
  });

  it("an approved request whose code is gone can be asked for again", () => {
    expect(couponRequestState({ status: "approved", coupon: null }, NOW)).toBe("expired");
  });
});

describe("isRecentRequest", () => {
  it("is remembered for as long as a code lasts, and ignores junk", () => {
    expect(isRecentRequest(new Date(NOW).toISOString(), NOW)).toBe(true);
    expect(isRecentRequest(EARLIER, NOW)).toBe(true); // 12 days ago
    expect(isRecentRequest("2026-11-29T09:00:00Z", NOW)).toBe(false); // just over 14
    for (const raw of [null, "", "soon", "{}", LATER]) expect(isRecentRequest(raw, NOW), String(raw)).toBe(false);
  });
});

describe("firstOrderStep", () => {
  it("one code per number: create, keep, renew, or refuse", () => {
    expect(firstOrderStep(null, NOW)).toBe("create");
    expect(firstOrderStep(firstOrder, NOW)).toBe("reuse");
    expect(firstOrderStep({ ...firstOrder, expires_at: EARLIER }, NOW)).toBe("renew");
    expect(firstOrderStep({ ...firstOrder, used_at: EARLIER, expires_at: EARLIER }, NOW)).toBe("used");
  });
});

describe("expiry", () => {
  it("is 14 days for a first-order code", () => {
    const from = new Date(NOW);
    expect(FIRST_ORDER_VALID_DAYS).toBe(14);
    expect(couponExpiry(from, FIRST_ORDER_VALID_DAYS).toISOString()).toBe("2026-12-27T10:00:00.000Z");
  });

  it("is shown as the Cairo date, with western digits", () => {
    // 23:30 UTC is already the next day in Cairo.
    expect(couponDateText("2026-12-26T23:30:00Z", false)).toBe("27 December 2026");
    expect(couponDateText("2026-12-26T23:30:00Z", true)).toMatch(/^27 ديسمبر 2026$/);
  });
});

describe("refusal texts", () => {
  it("every reason has its own text in both languages", () => {
    const rejections: CouponRejection[] = ["invalid", "used", "expired", "wrong_phone", "not_first_order"];
    const refusals: FirstOrderRefusal[] = [
      "invalid_phone", "not_first_order", "used", "rejected", "rate_limited", "human_check", "unavailable",
    ];
    for (const isAr of [true, false]) {
      expect(new Set(rejections.map((r) => couponRejectionText(r, isAr))).size).toBe(rejections.length);
      expect(new Set(refusals.map((r) => firstOrderRefusalText(r, isAr))).size).toBe(refusals.length);
    }
    expect(couponRejectionText("wrong_phone", true)).toContain("رقم موبايل تاني");
    expect(firstOrderRefusalText("not_first_order", false)).toContain("first order only");
  });
});

describe("rate limits", () => {
  it("caps requests per network and per number", () => {
    expect(LIMITS.firstOrderPerIp.max).toBeLessThanOrEqual(LIMITS.orderPerIp.max);
    expect(LIMITS.firstOrderPerPhone.windowSeconds).toBe(24 * 60 * 60);
    // Leaves most of Resend's free 100 emails a day to new-order alerts.
    expect(LIMITS.couponAlertsPerDay.max).toBeLessThanOrEqual(50);
  });
});
