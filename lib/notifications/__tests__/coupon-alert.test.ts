import { describe, expect, it } from "vitest";
import { couponAlert } from "../coupon-alert";

const base = { id: "0b1d6c1e-0000-4000-8000-000000000001", phone: "1012345678", productName: null };

describe("couponAlert", () => {
  it("links to the request and names the page it came from", () => {
    const home = couponAlert(base, "https://shop.test/");
    expect(home.text).toContain("https://shop.test/admin/coupons/0b1d6c1e-0000-4000-8000-000000000001");
    expect(home.text).toContain("الصفحة الرئيسية");
    expect(couponAlert({ ...base, productName: "ميلانو كلاسيك" }, "https://shop.test").text).toContain("ميلانو كلاسيك");
  });

  it("never carries the full number", () => {
    const { subject, text } = couponAlert(base, "https://shop.test");
    expect(subject).toContain("5678");
    expect(subject + text).not.toContain("12345678");
  });
});
