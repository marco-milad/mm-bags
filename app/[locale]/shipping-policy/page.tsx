import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { hasLocale } from "@/lib/i18n-config";
import { localeAlternates } from "@/lib/seo/site";
import { FREE_SHIPPING_FROM } from "@/lib/checkout/schema";
import { FAST_AREA_AR, FAST_AREA_EN } from "@/lib/shipping/shared";
import {
  Body,
  Bullet,
  PolicyHeader,
  RelatedLinks,
  Section,
} from "@/components/policy/PolicyComponents";

// Static with hourly ISR. These pages fetch nothing of their own; the only
// per-request data in the tree is the [locale] layout's navigation, which is
// now read through the cookie-free public client. An hour bounds how stale
// the mega-menu can get, since the Step 5B invalidation helpers target the
// catalogue routes rather than the content pages.
export const revalidate = 3600;

// Since 2026-12-28 (owner): a distribution centre in Cairo, same-day
// delivery in Cairo and Giza, 1–2 days elsewhere. Shipping prices are low
// and agreed on the confirmation call, so no price table here, and there is
// no cash-collection fee.
export async function generateMetadata({
  params,
}: PageProps<"/[locale]/shipping-policy">): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(locale)) return {};
  const isAr = locale === "ar";
  return {
    title: isAr
      ? "سياسة الشحن والتوصيل | M.M Bags"
      : "Shipping & Delivery Policy | M.M Bags",
    description: isAr
      ? `M.M Bags ليها مركز توزيع في القاهرة: توصيل ${FAST_AREA_AR} في نفس اليوم، وباقي الـ 27 محافظة خلال يوم أو اتنين. أسعار شحن بسيطة من غير رسوم تحصيل، ومجاني من ${FREE_SHIPPING_FROM} ج.م.`
      : `M.M Bags has a distribution centre in Cairo: same-day delivery in ${FAST_AREA_EN}, 1–2 days to the other governorates. Low shipping rates with no cash-collection fee, free from LE ${FREE_SHIPPING_FROM}.`,
    alternates: localeAlternates("/shipping-policy", locale),
  };
}

export default async function ShippingPolicyPage({
  params,
}: PageProps<"/[locale]/shipping-policy">) {
  const { locale } = await params;
  if (!hasLocale(locale)) notFound();
  const isAr = locale === "ar";

  return (
    <article className="bg-[var(--color-bg)]">
      <PolicyHeader
        eyebrow={isAr ? "السياسات" : "Policies"}
        title={isAr ? "سياسة الشحن والتوصيل" : "Shipping & Delivery Policy"}
        subtitle={
          isAr
            ? `بنوصل لكل 27 محافظة في مصر، و${FAST_AREA_AR} في نفس اليوم. هنا التفاصيل اللي محتاج تعرفها.`
            : `We deliver to every governorate in Egypt, and to ${FAST_AREA_EN} the same day. Here's what to expect.`
        }
        updated={isAr ? "آخر تحديث: ديسمبر 2026" : "Last updated: December 2026"}
      />

      <div className="mx-auto max-w-3xl space-y-10 px-4 pb-20 md:px-6 md:pb-24">
        <Section title={isAr ? "نظرة سريعة" : "At a glance"}>
          <ul className="space-y-2 ps-0 [&>li]:list-none">
            <Bullet isAr={isAr}>
              {isAr
                ? "بنشحن لكل 27 محافظة في مصر، بما فيها الصعيد ومدن القناة والساحل."
                : "We deliver to all 27 governorates — including Upper Egypt, the Canal cities, and the North Coast."}
            </Bullet>
            <Bullet isAr={isAr}>
              {isAr
                ? `${FAST_AREA_AR}: بيوصلك في نفس اليوم، خلال ساعات من تأكيد الطلب معاك، من مركز التوزيع بتاعنا في القاهرة.`
                : `${FAST_AREA_EN}: it arrives the same day, within hours of confirming the order with you, from our distribution centre in Cairo.`}
            </Bullet>
            <Bullet isAr={isAr}>
              {isAr
                ? "باقي المحافظات: بيوصلك خلال يوم أو اتنين من تأكيد الطلب."
                : "Every other governorate: it arrives within 1–2 days of confirming the order."}
            </Bullet>
            <Bullet isAr={isAr}>
              {isAr
                ? `أسعار الشحن بسيطة، وبنتفق على السعر معاك لما نكلمك نأكد الطلب. مفيش رسوم تحصيل، والشحن مجاني لأي طلب من ${FREE_SHIPPING_FROM} ج.م.`
                : `Shipping rates are low, and we agree the price with you when we call to confirm the order. No cash-collection fee, and shipping is free on every order from LE ${FREE_SHIPPING_FROM}.`}
            </Bullet>
          </ul>
        </Section>

        <Section title={isAr ? "مواعيد تجهيز الطلب" : "Order processing"}>
          <Body isAr={isAr}>
            {isAr
              ? "بنكلّمك نأكد الطلب ونتفق على سعر الشحن خلال 24 ساعة من ما تطلبه، وبعدها بنجهزه ونبعته. أول ما يطلع مع المندوب، التاريخ المتوقع للوصول بيظهرلك في صفحة تتبع الطلب."
              : "We call you within 24 hours of your order to confirm it and agree the shipping price, then pack it and send it out. As soon as it's with the courier, the expected arrival date shows on your order tracking page."}
          </Body>
          <Body isAr={isAr}>
            {isAr
              ? "بنستلم ونوصّل كل يوم، حتى يوم الجمعة."
              : "We pick up and deliver every day, Fridays included."}
          </Body>
        </Section>

        <Section title={isAr ? "مدة التوصيل" : "Delivery time"}>
          <Body isAr={isAr}>
            {isAr
              ? `لينا مركز توزيع في القاهرة، فطلبات ${FAST_AREA_AR} بتوصل في نفس اليوم، خلال ساعات من ما نأكد الطلب معاك. المركز ده للتوصيل بس، مش فرع للبيع.`
              : `We have a distribution centre in Cairo, so orders to ${FAST_AREA_EN} arrive the same day, within hours of confirming the order with you. The centre handles delivery only; it isn't a shop.`}
          </Body>
          <Body isAr={isAr}>
            {isAr
              ? "باقي المحافظات بتوصلها الطلبات خلال يوم أو اتنين من تأكيد الطلب. المندوب بيكلّمك قبل ما يوصل عشان ينسّق معاك ميعاد الاستلام."
              : "Orders to every other governorate arrive within 1–2 days of confirmation. The courier calls you beforehand to arrange the handover."}
          </Body>
        </Section>

        <Section title={isAr ? "أسعار الشحن" : "Shipping prices"}>
          <Body isAr={isAr}>
            {isAr
              ? "أسعار الشحن عندنا بسيطة، وبتختلف حسب المحافظة والمنطقة. علشان كده سعر الشحن مش بيتحسب في صفحة الدفع: بنتفق عليه معاك في مكالمة تأكيد الطلب، قبل ما نبعته."
              : "Our shipping rates are low and vary by governorate and area. That's why shipping isn't added at checkout: we agree the price with you on the confirmation call, before we send the order."}
          </Body>
          <Body isAr={isAr}>
            {isAr
              ? `الطلبات اللي منتجاتها من ${FREE_SHIPPING_FROM} ج.م وأكتر شحنها مجاني.`
              : `Orders with products worth LE ${FREE_SHIPPING_FROM} or more ship free.`}
          </Body>
          <Body isAr={isAr}>
            {isAr
              ? "مفيش رسوم تحصيل على الدفع عند الاستلام: بتدفع للمندوب تمن الطلب والشحن اللي اتفقنا عليه بس."
              : "There's no collection fee on cash on delivery: you pay the courier for the order and the shipping we agreed, nothing more."}
          </Body>
        </Section>

        <Section title={isAr ? "تتبع الطلب" : "Tracking your order"}>
          <Body isAr={isAr}>
            {isAr ? (
              <>
                بمجرد ما الطلب يطلع للمندوب، بنبعتلك رابط متابعة على WhatsApp أو SMS. تقدر كمان تتابع طلبك أي وقت من{" "}
                <Link
                  href={`/${locale}/track`}
                  className="text-[var(--color-accent-dark)] underline-offset-4 hover:underline"
                >
                  صفحة التتبع
                </Link>{" "}
                باستخدام رقم الطلب.
              </>
            ) : (
              <>
                The moment your order ships, we send a tracking link via WhatsApp or SMS. You can also check the status any time on the{" "}
                <Link
                  href={`/${locale}/track`}
                  className="text-[var(--color-accent-dark)] underline-offset-4 hover:underline"
                >
                  tracking page
                </Link>{" "}
                using your order number.
              </>
            )}
          </Body>
        </Section>

        <Section title={isAr ? "دقة العنوان وبيانات التواصل" : "Address & contact accuracy"}>
          <Body isAr={isAr}>
            {isAr
              ? "اتأكد دايماً إن العنوان ورقم الموبايل اللي بتكتبهم وقت الطلب كاملين وصح. لو المندوب ما لقاش الموقع أو الموبايل مقفول، بنرجع نتواصل معاك، وكل تأخير بسبب ده مش بنقدر نضمن مواعيده."
              : "Please make sure your address and phone number are complete and accurate at checkout. If the courier can't reach the address or your phone is unreachable, we'll contact you to re-arrange — any delay caused this way falls outside our delivery promise."}
          </Body>
          <Body isAr={isAr}>
            {isAr
              ? "بعد ما الطلب يتأكد بساعة، تقدر تعدل العنوان بالتواصل معنا فوراً. بعد كده الشحنة بتكون اتسلمت لمزود الخدمة وبيصعب تعديلها."
              : "You have one hour after confirming the order to update the address by contacting us. After that, the shipment is handed to the courier and changes become difficult."}
          </Body>
        </Section>

        <Section title={isAr ? "إعادة المحاولة والشحنات المرفوضة" : "Re-delivery & refused shipments"}>
          <Body isAr={isAr}>
            {isAr
              ? "لو المندوب ما قدرش يسلم الطلب من أول محاولة، بيحاول تاني تلقائياً في اليوم اللي بعده. لو الـ 3 محاولات اتعملت من غير ما الطلب يتسلم، الشحنة بترجع للمخزن وبنتواصل معاك لتأكيد عنوان جديد أو إلغاء الطلب."
              : "If the courier can't deliver on the first attempt, they'll automatically try again the next day. After three failed attempts, the shipment returns to our warehouse and we contact you to confirm a new address or cancel the order."}
          </Body>
          <Body isAr={isAr}>
            {isAr
              ? "لو اخترت الدفع عند الاستلام ورفضت تستلم الشحنة، رسوم الإرجاع الإجبارية ممكن تتخصم من أي طلب جديد."
              : "If you chose cash on delivery and refuse the shipment, the carrier's mandatory return fee may be deducted from any subsequent order."}
          </Body>
        </Section>

        <RelatedLinks
          isAr={isAr}
          items={[
            {
              href: `/${locale}/track`,
              ar: "تتبع طلبك دلوقتي",
              en: "Track your order now",
            },
            {
              href: `/${locale}/faq`,
              ar: "الأسئلة الشائعة — قسم الشحن",
              en: "FAQ — Shipping section",
            },
            {
              href: `/${locale}/refund-policy`,
              ar: "سياسة الإرجاع والاسترداد",
              en: "Refund & return policy",
            },
            {
              href: `/${locale}/contact`,
              ar: "تواصل معنا للاستفسارات",
              en: "Contact us with any questions",
            },
          ]}
        />
      </div>
    </article>
  );
}
