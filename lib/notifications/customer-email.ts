import "server-only";

import { emailFrom, getResend, replyToEmail } from "@/lib/email";
import { instapayExpirationBusinessHours } from "@/lib/orders/instapay-expiry";
import { orderLinkPath } from "@/lib/orders/share";
import { SITE_URL } from "@/lib/seo/site";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";
import { orderConfirmationEmail } from "./order-confirmation";

/**
 * Emails to shoppers. Only once the store sends from its own domain:
 * Resend's shared test sender (onboarding@resend.dev) can reach the Resend
 * account owner alone, so every customer send would just fail.
 */
export function canEmailCustomers(): boolean {
  if (!process.env.RESEND_API_KEY) return false;
  return !/@resend\.dev>?\s*$/i.test(emailFrom());
}

const EMAIL_RE = /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/;

/**
 * Called through after() once an order has fully committed. Never throws:
 * a mail problem must not touch an order the shopper already has.
 *
 * `accountEmail` is the signed-in shopper's address, used when the checkout
 * email field was left empty.
 */
export async function sendOrderConfirmation(
  orderId: string,
  locale: "ar" | "en",
  accountEmail: string | null,
): Promise<void> {
  if (!canEmailCustomers()) return;
  try {
    const { data, error } = await getSupabaseAdminClient()
      .from("orders")
      // "*": late columns (coupon_code, view_token) must not break the email.
      .select(
        "*, items:order_items(qty, unit_price, snapshot_name, product:products(name_en), variant:product_variants(color_ar, color_en, size_label_ar, size_inches))",
      )
      .eq("id", orderId)
      .single();
    if (error || !data) {
      console.error("[customer-email] order not readable:", error?.message);
      return;
    }
    const o = data as unknown as {
      order_number: string;
      created_at: string;
      payment_method: "cod" | "instapay" | "card";
      guest_email: string | null;
      subtotal: number;
      shipping_fee: number | null;
      cod_fee: number;
      discount_amount: number;
      total: number;
      coupon_code?: string | null;
      view_token?: string | null;
      shipping_address: {
        name?: string;
        email?: string | null;
        governorate?: string;
        city?: string;
      } | null;
      items: {
        qty: number;
        unit_price: number;
        snapshot_name: string | null;
        product: { name_en: string | null } | null;
        variant: {
          color_ar: string | null;
          color_en: string | null;
          size_label_ar: string | null;
          size_inches: number | null;
        } | null;
      }[];
    };

    const to = [o.shipping_address?.email, o.guest_email, accountEmail]
      .map((v) => v?.trim())
      .find((v): v is string => !!v && EMAIL_RE.test(v));
    if (!to) return;

    const isAr = locale === "ar";
    const orderUrl = o.view_token
      ? `${SITE_URL}${orderLinkPath(locale, o.view_token)}`
      : `${SITE_URL}/${locale}/track/${encodeURIComponent(o.order_number)}`;
    const whatsappDigits = (process.env.NEXT_PUBLIC_WHATSAPP_NUMBER ?? "+201229749608").replace(/\D/g, "");

    const content = orderConfirmationEmail({
      locale,
      orderNumber: o.order_number,
      createdAt: o.created_at,
      customerName: o.shipping_address?.name ?? null,
      paymentMethod: o.payment_method,
      items: o.items.map((i) => {
        const v = i.variant;
        const inches = v?.size_inches != null ? (isAr ? `${v.size_inches} بوصة` : `${v.size_inches} inch`) : null;
        return {
          name: isAr ? i.snapshot_name : (i.product?.name_en ?? i.snapshot_name),
          qty: i.qty,
          unitPrice: Number(i.unit_price),
          color: isAr ? (v?.color_ar ?? null) : (v?.color_en ?? v?.color_ar ?? null),
          // size_label_ar has no English twin: English prefers the inches.
          option: isAr ? (v?.size_label_ar ?? inches) : (inches ?? v?.size_label_ar ?? null),
        };
      }),
      subtotal: Number(o.subtotal),
      shippingFee: o.shipping_fee === null ? null : Number(o.shipping_fee),
      codFee: Number(o.cod_fee),
      discount: Number(o.discount_amount),
      total: Number(o.total),
      couponCode: o.coupon_code ?? null,
      governorate: o.shipping_address?.governorate ?? null,
      city: o.shipping_address?.city ?? null,
      orderUrl,
      whatsappDigits,
      instapayHours: o.payment_method === "instapay" ? instapayExpirationBusinessHours() : null,
      siteUrl: SITE_URL,
    });

    const replyTo = replyToEmail();
    const { error: sendError } = await getResend().emails.send({
      from: emailFrom(),
      to,
      subject: content.subject,
      html: content.html,
      text: content.text,
      ...(replyTo ? { replyTo } : {}),
    });
    if (sendError) console.error("[customer-email] order confirmation failed:", sendError.message);
  } catch (err) {
    console.error("[customer-email] sendOrderConfirmation failed:", err instanceof Error ? err.message : "unknown");
  }
}
