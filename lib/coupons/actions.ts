"use server";

import { after } from "next/server";
import { z } from "zod";
import { notifyCouponRequest } from "@/lib/notifications/owner-alert";
import { hitLimit, hitLimits, requestIp } from "@/lib/security/rate-limit";
import { verifyHuman } from "@/lib/security/turnstile";
import {
  couponPhoneKey,
  normalizeCouponCode,
  type CouponRejection,
  type FirstOrderRefusal,
} from "./code";
import {
  findUsableCoupon,
  firstOrderCodeFor,
  phoneHasOrdered,
  submitCouponRequest,
} from "./server";

export type CheckCouponResult =
  | {
      ok: true;
      code: string;
      percentOff: number;
      /** A first-order code: only good with the phone it was checked with. */
      phoneBound: boolean;
    }
  | { ok: false; reason: CouponRejection | "rate_limited" };

/**
 * Checkout preview: "does this code work for an order from this phone?"
 * Rate-limited per network so the code space can't be brute-forced.
 * placeOrder re-validates and redeems.
 */
export async function checkCoupon(raw: unknown, phone?: unknown): Promise<CheckCouponResult> {
  const limited = await hitLimit("couponPerIp", await requestIp());
  if (!limited.ok) return { ok: false, reason: "rate_limited" };
  const code = normalizeCouponCode(raw);
  if (!code) return { ok: false, reason: "invalid" };
  const found = await findUsableCoupon(code, { phone: typeof phone === "string" ? phone : null });
  return found.ok ? { ok: true, ...found.coupon } : { ok: false, reason: found.reason };
}

/**
 * Checkout: the approved first-order code for the phone on this order, or
 * null. Nothing else is said, so a shopper without a code sees no offer.
 */
export async function myFirstOrderCode(phone: unknown): Promise<string | null> {
  const key = couponPhoneKey(phone);
  if (!key) return null;
  const limited = await hitLimit("couponLookupPerIp", await requestIp());
  return limited.ok ? firstOrderCodeFor(key) : null;
}

export type FirstOrderRequestResult =
  | { ok: true; state: "received" | "ready" }
  | { ok: false; reason: FirstOrderRefusal };

/**
 * "I'd like the first-order discount": files a request under this mobile
 * number for the owner to answer from /admin/coupons, and emails him. No
 * code is shown here. Refused for a number that has already ordered;
 * placeOrder checks that again, since an order can come in between.
 */
export async function requestFirstOrderCoupon(
  rawPhone: unknown,
  from: { locale: string; productId?: string | null },
  /** Cloudflare Turnstile token; only required once Turnstile is configured. */
  turnstileToken?: string | null,
): Promise<FirstOrderRequestResult> {
  const phone = couponPhoneKey(rawPhone);
  if (!phone) return { ok: false, reason: "invalid_phone" };

  // The answer also says whether a number has ordered before, so the caps
  // stop anyone from running a list of numbers through it.
  const ip = await requestIp();
  const limited = await hitLimits([
    ["firstOrderPerIp", ip],
    ["firstOrderPerPhone", phone],
  ]);
  if (!limited.ok) return { ok: false, reason: "rate_limited" };
  if (!(await verifyHuman(turnstileToken, ip, "firstOrderCoupon"))) {
    return { ok: false, reason: "human_check" };
  }

  const hasOrdered = await phoneHasOrdered(phone);
  if (hasOrdered === null) return { ok: false, reason: "unavailable" };
  if (hasOrdered) return { ok: false, reason: "not_first_order" };

  const r = await submitCouponRequest(phone, {
    locale: from?.locale === "en" ? "en" : "ar",
    productId: z.uuid().safeParse(from?.productId).data ?? null,
  });
  if (!r.ok) return r;
  if (r.state === "received" && r.newId) {
    const id = r.newId;
    after(() => notifyCouponRequest(id));
  }
  return { ok: true, state: r.state };
}
