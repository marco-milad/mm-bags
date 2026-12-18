import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, Copy, MessageCircle } from "lucide-react";
import { z } from "zod";
import { requireAdmin } from "@/lib/admin/auth";
import { orderStatusLabel } from "@/lib/admin/labels";
import { getAdminLocale } from "@/lib/admin/locale";
import { getCouponRequest, listOrdersOfMobile } from "@/lib/queries/admin-coupons";
import { FIRST_ORDER_PERCENT_OFF, FIRST_ORDER_VALID_DAYS, couponDateText } from "@/lib/coupons/code";
import { firstOrderCodeText, firstOrderGreetingText } from "@/lib/coupons/share";
import { customerWhatsappHref } from "@/lib/orders/share";
import { SITE_URL } from "@/lib/seo/site";
import { RequestStateBadge } from "@/components/admin/coupons/RequestState";
import { ReviewButtons } from "@/components/admin/coupons/ReviewButtons";
import { TimeLeft } from "@/components/admin/orders/LateConfirmation";
import { formatPriceEGP } from "@/lib/utils";

export const dynamic = "force-dynamic";

/** One discount request (or a code the owner made himself): decide, then answer the customer on WhatsApp. */
export default async function CouponRequestPage({ params }: PageProps<"/admin/coupons/[id]">) {
  await requireAdmin(["admin", "manager"]);
  const locale = await getAdminLocale();
  const isAr = locale === "ar";
  const { id } = await params;
  const request = z.uuid().safeParse(id).success ? await getCouponRequest(id) : null;
  if (!request) notFound();
  const orders = await listOrdersOfMobile(request.mobile);

  const { state, coupon } = request;
  const byOwner = request.origin === "admin";
  // The code's own terms once there is one; the site offer before.
  const percent = coupon?.percent_off ?? FIRST_ORDER_PERCENT_OFF;
  // Same rule as checkout: a cancelled order doesn't count as their first.
  const hasOrdered = orders.some((o) => o.status !== "cancelled");
  const BackArrow = isAr ? ArrowRight : ArrowLeft;
  const when = (iso: string) =>
    new Date(iso).toLocaleString(isAr ? "ar-EG" : "en-US", {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: "Africa/Cairo",
    });

  // The code worth sending: active, and checkout would accept it.
  const live = state === "ready" && !hasOrdered ? coupon : null;
  const whatsapp = (text: string) => customerWhatsappHref(request.mobile, text);
  const codeText = (reminder: boolean) =>
    live
      ? firstOrderCodeText({
          locale: request.locale,
          code: live.code,
          percentOff: live.percent_off,
          expiresAt: live.expires_at,
          siteUrl: SITE_URL,
          productSlug: request.product?.slug,
          reminder,
          asked: !byOwner,
        })
      : firstOrderGreetingText(request.locale);
  const canApprove = !hasOrdered && (state === "pending" || state === "expired" || state === "rejected");

  return (
    <div className="space-y-6">
      <Link
        href="/admin/coupons"
        className="inline-flex items-center gap-1.5 text-xs text-[var(--color-text-secondary)] hover:text-[var(--color-text)]"
      >
        <BackArrow className="h-3 w-3" />
        {isAr ? "رجوع لكوبونات الخصم" : "Back to discount coupons"}
      </Link>

      <header className="flex flex-wrap items-baseline justify-between gap-3">
        <div>
          <p className="text-xs text-[var(--color-text-secondary)]">
            {byOwner
              ? isAr
                ? `كود خصم ${percent}% على أول طلب، عملته من لوحة التحكم`
                : `${percent}% first-order code you made from the dashboard`
              : isAr
                ? `طلب خصم ${percent}% على أول طلب`
                : `Request for ${percent}% off a first order`}
          </p>
          <h1 className="font-display text-2xl text-[var(--color-text)]">
            <span dir="ltr">{request.mobile}</span>
          </h1>
          <p className="mt-1 text-xs text-[var(--color-text-secondary)]">
            {byOwner ? (isAr ? "اتعمل " : "Made ") : isAr ? "اتطلب " : "Asked "}
            {when(request.requested_at)}
          </p>
        </div>
        <RequestStateBadge state={state} isAr={isAr}>
          {state === "pending" && (
            <span className="ms-1.5">
              · <TimeLeft createdAt={request.requested_at} isAr={isAr} />
            </span>
          )}
        </RequestStateBadge>
      </header>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="space-y-4 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] p-5">
          <h2 className="text-sm font-semibold text-[var(--color-text)]">
            {isAr ? "الرد على العميل" : "Answer the customer"}
          </h2>

          {hasOrdered && state !== "used" && (
            <p className="rounded-md bg-[var(--color-warning)]/10 px-3 py-2 text-xs leading-5 text-[var(--color-text)]">
              {isAr
                ? "الرقم ده عنده طلب على الموقع، والخصم لأول طلب بس، فالكود مش هيشتغل معاه في صفحة الدفع."
                : "This number already has an order, and the discount is for a first order only, so a code won't work for it at checkout."}
            </p>
          )}

          {live && (
            <div>
              <p className="text-xs text-[var(--color-text-secondary)]">
                {isAr ? "كود العميل" : "Customer's code"}
              </p>
              <p className="mt-1 font-mono text-xl font-semibold tracking-wider text-[var(--color-primary)]">
                <span dir="ltr" className="select-all">
                  {live.code}
                </span>
              </p>
            </div>
          )}

          {canApprove && (
            <div className="space-y-3">
              <p className="text-xs leading-5 text-[var(--color-text-secondary)]">
                {isAr
                  ? `لما توافق، بيطلع كود خصم ${percent}% للرقم ده بس، صالح ${FIRST_ORDER_VALID_DAYS} يوم من دلوقتي. بعدها هيظهرلك زرار تبعته بيه على واتساب.`
                  : `Approving creates a ${percent}% code for this number only, valid for ${FIRST_ORDER_VALID_DAYS} days from now. You'll then get a button to send it on WhatsApp.`}
              </p>
              <ReviewButtons
                id={request.id}
                canReject={state === "pending"}
                approveLabel={
                  state === "expired"
                    ? isAr
                      ? `جدّد الكود ${FIRST_ORDER_VALID_DAYS} يوم`
                      : `Renew for ${FIRST_ORDER_VALID_DAYS} days`
                    : isAr
                      ? "وافق وطلّع الكود"
                      : "Approve and create code"
                }
                isAr={isAr}
              />
            </div>
          )}

          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <a
              href={whatsapp(codeText(false)) ?? undefined}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[#25D366] px-5 text-sm font-semibold text-white transition hover:opacity-90"
            >
              <MessageCircle className="h-4 w-4 shrink-0" />
              <span>
                {live
                  ? isAr
                    ? "ابعت الكود على واتساب"
                    : "Send the code on WhatsApp"
                  : isAr
                    ? "افتح واتساب العميل"
                    : "Open customer's WhatsApp"}
              </span>
              {/* The number the chat opens on, so it's clear whose it is. */}
              <span dir="ltr" className="font-mono text-xs font-normal opacity-90">
                {request.mobile}
              </span>
            </a>
            {live && (
              <a
                href={whatsapp(live.code) ?? undefined}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-11 items-center gap-2 rounded-full border border-[#25D366] px-5 text-sm font-semibold text-[#128C7E] transition hover:bg-[#25D366]/10"
              >
                <Copy className="h-4 w-4 shrink-0" />
                {isAr ? "ابعت الكود لوحده" : "Send the code on its own"}
              </a>
            )}
            {live && (
              <a
                href={whatsapp(codeText(true)) ?? undefined}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-11 items-center text-xs font-medium text-[var(--color-primary)] underline underline-offset-4"
              >
                {isAr ? "أو ابعت رسالة تذكير" : "Or send a reminder"}
              </a>
            )}
          </div>
          {live && (
            <p className="text-xs leading-5 text-[var(--color-text-secondary)]">
              {isAr
                ? "ابعت الرسالة الأول، وبعدها «الكود لوحده» في رسالة تانية: العميل يضغط عليها ضغطة طويلة وينسخ الكود بس، من غير باقي الكلام."
                : "Send the message first, then the code on its own as a second message: the customer long-presses it and copies just the code."}
            </p>
          )}
        </section>

        <section className="space-y-4 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] p-5">
          <h2 className="text-sm font-semibold text-[var(--color-text)]">{isAr ? "التفاصيل" : "Details"}</h2>
          <dl className="space-y-2 text-sm">
            <Row label={isAr ? "طلبه من" : "Asked from"}>
              {byOwner ? (
                isAr ? (
                  "إنت من لوحة التحكم"
                ) : (
                  "You, from the dashboard"
                )
              ) : request.product ? (
                <Link
                  href={`/${locale}/products/${request.product.slug}`}
                  target="_blank"
                  className="text-[var(--color-primary)] underline underline-offset-4"
                >
                  {isAr ? request.product.name_ar : request.product.name_en}
                </Link>
              ) : isAr ? (
                "الصفحة الرئيسية"
              ) : (
                "Homepage"
              )}
            </Row>
            <Row label={isAr ? "لغة الموقع عنده" : "Site language"}>
              {request.locale === "ar" ? (isAr ? "عربي" : "Arabic") : isAr ? "إنجليزي" : "English"}
            </Row>
            {request.reviewed_at && (
              <Row label={isAr ? "اتراجع" : "Reviewed"}>{when(request.reviewed_at)}</Row>
            )}
            {coupon && state !== "pending" && (
              <>
                <Row label={isAr ? "الكود" : "Code"}>
                  <span dir="ltr" className="font-mono">
                    {coupon.code}
                  </span>
                </Row>
                <Row label={isAr ? "النسبة" : "Discount"}>{coupon.percent_off}%</Row>
                {coupon.expires_at && (
                  <Row label={isAr ? "صالح لحد" : "Valid until"}>{couponDateText(coupon.expires_at, isAr)}</Row>
                )}
                {coupon.used_at && (
                  <Row label={isAr ? "اتستخدم في" : "Used on"}>
                    {coupon.order_id && coupon.order_number ? (
                      <Link
                        href={`/admin/orders/${coupon.order_id}`}
                        className="font-mono text-[12px] text-[var(--color-primary)] underline underline-offset-4"
                      >
                        {coupon.order_number}
                      </Link>
                    ) : (
                      when(coupon.used_at)
                    )}
                  </Row>
                )}
              </>
            )}
          </dl>

          <div className="border-t border-[var(--color-border)] pt-4">
            <h3 className="text-xs text-[var(--color-text-secondary)]">
              {isAr ? "طلبات الرقم ده أونلاين" : "This number's online orders"}
            </h3>
            {orders.length === 0 ? (
              <p className="mt-2 text-sm text-[var(--color-text)]">
                {isAr ? "مفيش. ده عميل جديد." : "None. This is a new customer."}
              </p>
            ) : (
              <ul className="mt-2 space-y-2 text-sm">
                {orders.map((o) => (
                  <li key={o.id} className="flex flex-wrap items-baseline justify-between gap-2">
                    <Link
                      href={`/admin/orders/${o.id}`}
                      className="font-mono text-[12px] text-[var(--color-primary)] underline underline-offset-4"
                    >
                      {o.order_number}
                    </Link>
                    <span className="text-xs text-[var(--color-text-secondary)]">
                      {orderStatusLabel(o.status ?? "pending", locale)} · {formatPriceEGP(Number(o.total))}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <dt className="shrink-0 text-xs text-[var(--color-text-secondary)]">{label}</dt>
      <dd className="min-w-0 text-end text-[var(--color-text)]">{children}</dd>
    </div>
  );
}
