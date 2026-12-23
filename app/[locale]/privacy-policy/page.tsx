import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { hasLocale } from "@/lib/i18n-config";
import { localeAlternates } from "@/lib/seo/site";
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

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/privacy-policy">): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(locale)) return {};
  const isAr = locale === "ar";
  return {
    title: isAr
      ? "سياسة الخصوصية | M.M Bags"
      : "Privacy Policy | M.M Bags",
    description: isAr
      ? "بياناتك في M.M Bags — إيه اللي بنجمعه، ليه، مع مين بنشاركه، وحقوقك تحت قانون حماية البيانات المصري (١٥١ لسنة ٢٠٢٠)."
      : "Your data at M.M Bags — what we collect, why, who we share it with, and your rights under Egypt's Personal Data Protection Law (151/2020).",
    alternates: localeAlternates("/privacy-policy", locale),
  };
}

export default async function PrivacyPolicyPage({
  params,
}: PageProps<"/[locale]/privacy-policy">) {
  const { locale } = await params;
  if (!hasLocale(locale)) notFound();
  const isAr = locale === "ar";

  return (
    <article className="bg-[var(--color-bg)]">
      <PolicyHeader
        eyebrow={isAr ? "السياسات" : "Policies"}
        title={isAr ? "سياسة الخصوصية" : "Privacy Policy"}
        subtitle={
          isAr
            ? "بياناتك ليك. هنا شرح واضح لكل ما نجمعه، ليه، ومع مين بنشاركه."
            : "Your data is yours. Here's a clear breakdown of what we collect, why, and who we share it with."
        }
        updated={isAr ? "آخر تحديث: ديسمبر 2026" : "Last updated: December 2026"}
      />

      <div className="mx-auto max-w-3xl space-y-10 px-4 pb-20 md:px-6 md:pb-24">
        <Section title={isAr ? "نظرة سريعة" : "At a glance"}>
          <ul className="space-y-2 ps-0 [&>li]:list-none">
            <Bullet isAr={isAr}>
              {isAr
                ? "بنجمع بس البيانات اللي محتاجينها عشان نوصّلك طلبك ونتواصل معاك."
                : "We collect only what we need to fulfil your order and stay in touch."}
            </Bullet>
            <Bullet isAr={isAr}>
              {isAr
                ? "ما بنبيعش بياناتك لحد. ولو وافقت على الكوكيز بس، بنستخدم Google Analytics وMeta عشان نقيس الزيارات وإعلاناتنا."
                : "We never sell your data. Only if you accept cookies do we use Google Analytics and Meta to measure visits and our ads."}
            </Bullet>
            <Bullet isAr={isAr}>
              {isAr
                ? "من حقك تعرف اللي عندنا عنك، تصحّحه، أو تطلب حذفه في أي وقت."
                : "You have the right to access, correct, or delete your data at any time."}
            </Bullet>
            <Bullet isAr={isAr}>
              {isAr
                ? "بنستخدم مقدمي خدمات موثوقين (Supabase، Paymob، Twilio، Resend، Vercel) — كلهم ملتزمين بمعايير أمان الصناعة."
                : "We use trusted service providers (Supabase, Paymob, Twilio, Resend, Vercel) — all bound by industry-standard security."}
            </Bullet>
          </ul>
        </Section>

        <Section title={isAr ? "البيانات اللي بنجمعها" : "What we collect"}>
          <Body isAr={isAr}>
            {isAr
              ? "بنجمع البيانات دي عشان نقدر نخدمك، ومحدش تاني:"
              : "We collect the following categories of data, and no others:"}
          </Body>
          <ul className="space-y-2">
            <Bullet isAr={isAr}>
              <strong>
                {isAr ? "بيانات الحساب: " : "Account data: "}
              </strong>
              {isAr
                ? "إيميلك واسمك — لما تسجّل حساب أو تشترك في الـ newsletter."
                : "Your email and name — when you register an account or subscribe to the newsletter."}
            </Bullet>
            <Bullet isAr={isAr}>
              <strong>
                {isAr ? "بيانات الطلب: " : "Order data: "}
              </strong>
              {isAr
                ? "الاسم، رقم التليفون، عنوان الشحن، المنتجات، وتفاصيل الدفع (كارت أو دفع عند الاستلام)."
                : "Name, phone, shipping address, purchased items, and payment method (card or COD)."}
            </Bullet>
            <Bullet isAr={isAr}>
              <strong>
                {isAr ? "كود أول طلب: " : "First-order code: "}
              </strong>
              {isAr
                ? "لما تطلب خصم أول طلب، بنحفظ رقم موبايلك عشان نرد عليك على واتساب ونربط الكود بيه، وممكن نفكّرك بيه مرة واحدة قبل ما ينتهي."
                : "When you ask for the first-order discount, we store your mobile number to reply on WhatsApp and tie the code to it, and may remind you once before it expires."}
            </Bullet>
            <Bullet isAr={isAr}>
              <strong>
                {isAr ? "بيانات الدفع: " : "Payment data: "}
              </strong>
              {isAr
                ? "أرقام الكارت بتتعامل معاها Paymob مباشرة — إحنا مش بنشوفها ولا بنحفظها. بنستقبل بس مرجع للطلب وحالة الدفع."
                : "Card numbers are handled directly by Paymob — we never see or store them. We only receive a transaction reference and the payment status."}
            </Bullet>
            <Bullet isAr={isAr}>
              <strong>
                {isAr ? "التقييمات والمراجعات: " : "Reviews: "}
              </strong>
              {isAr
                ? "لما تشارك رأيك في منتج، بنحفظ الاسم اللي دخلته، المحافظة (اختياري)، ونص المراجعة."
                : "When you share a product review, we store the name you provided, your governorate (optional), and the review text."}
            </Bullet>
            <Bullet isAr={isAr}>
              <strong>
                {isAr ? "بيانات تقنية: " : "Technical data: "}
              </strong>
              {isAr
                ? "الـ IP، نوع المتصفح، وصفحات الموقع اللي زرتها — بنستخدمها بس عشان أمان الموقع وتحسينه."
                : "IP address, browser type, and pages visited — used only for site security and improvements."}
            </Bullet>
          </ul>
        </Section>

        <Section title={isAr ? "ليه بنجمع البيانات دي" : "Why we collect it"}>
          <Body isAr={isAr}>
            {isAr
              ? "كل نوع بيانات ليه سبب واضح ومباشر:"
              : "Every category has a clear, direct purpose:"}
          </Body>
          <ul className="space-y-2">
            <Bullet isAr={isAr}>
              {isAr
                ? "نوصّل طلبك للعنوان الصحيح ونتواصل معاك لو في مشكلة (رقم التليفون + العنوان)."
                : "To deliver your order to the correct address and reach you if there's an issue (phone + address)."}
            </Bullet>
            <Bullet isAr={isAr}>
              {isAr
                ? "نأكد عملية الدفع ونمنع الاحتيال (Paymob + إحنا)."
                : "To confirm payment and prevent fraud (Paymob + us)."}
            </Bullet>
            <Bullet isAr={isAr}>
              {isAr
                ? "نبعتلك تأكيد الطلب وتحديثات الشحن (WhatsApp + Email)."
                : "To send you order confirmations and shipping updates (WhatsApp + Email)."}
            </Bullet>
            <Bullet isAr={isAr}>
              {isAr
                ? "نبعتلك رسائل الـ newsletter لو انت اخترت تشترك — تقدر تلغي في أي وقت."
                : "To send you newsletter messages if you opted in — you can unsubscribe anytime."}
            </Bullet>
            <Bullet isAr={isAr}>
              {isAr
                ? "نحسّن تجربتك على الموقع ونحمي حسابك من أي محاولة اختراق."
                : "To improve your site experience and protect your account from abuse."}
            </Bullet>
          </ul>
        </Section>

        <Section title={isAr ? "مع مين بنشارك بياناتك" : "Who we share it with"}>
          <Body isAr={isAr}>
            {isAr
              ? "ما بنبيعش بياناتك أبداً. بنشاركها بس مع مقدمي خدمات محدودين، وبس بالقدر اللي محتاجينه عشان يقدروا يخدموك:"
              : "We never sell your data. We share it only with a small set of service providers, and only to the extent needed for them to serve you:"}
          </Body>
          <ul className="space-y-2">
            <Bullet isAr={isAr}>
              <strong>Supabase</strong>{" "}
              {isAr
                ? "— قاعدة البيانات وتخزين الصور. بيتحفظ فيها كل بيانات الحسابات والطلبات."
                : "— our database and file storage. Holds all account and order data."}
            </Bullet>
            <Bullet isAr={isAr}>
              <strong>Paymob</strong>{" "}
              {isAr
                ? "— بوابة الدفع بالكارت. بيستقبل بيانات الكارت مباشرة (إحنا مش بنشوفها)."
                : "— card payment gateway. Receives card details directly (we never see them)."}
            </Bullet>
            <Bullet isAr={isAr}>
              <strong>Twilio (WhatsApp)</strong>{" "}
              {isAr
                ? "— لإرسال رسائل WhatsApp لتأكيد الطلبات والتحديثات."
                : "— sends order confirmations and shipping updates via WhatsApp."}
            </Bullet>
            <Bullet isAr={isAr}>
              <strong>Resend</strong>{" "}
              {isAr
                ? "— لإرسال الإيميلات (تأكيد طلبك ليك، تنبيه لينا بطلبك أو بطلب الخصم، تأكيد الاشتراك، كوبونات، إلخ)."
                : "— sends transactional emails (your order confirmation, alerts to us about your order or discount request, subscription confirmations, coupons, etc.)."}
            </Bullet>
            <Bullet isAr={isAr}>
              <strong>Vercel</strong>{" "}
              {isAr
                ? "— بيستضيف الموقع نفسه. بيرى الطلبات HTTP الجاية للـ site."
                : "— hosts the site itself. Sees inbound HTTP requests to the site."}
            </Bullet>
            <Bullet isAr={isAr}>
              <strong>Google (Google Analytics)</strong>{" "}
              {isAr
                ? "— لو وافقت على الكوكيز بس: بيعدّ الزيارات ويقولنا الزباين جايين منين. التفاصيل تحت في «الكوكيز والتحليلات»."
                : "— only if you accept cookies: counts visits and tells us where visitors come from. Details under “Cookies and analytics” below."}
            </Bullet>
            <Bullet isAr={isAr}>
              <strong>Meta (Meta Pixel)</strong>{" "}
              {isAr
                ? "— لو وافقت على الكوكيز بس: بيقيس إعلاناتنا على فيسبوك وإنستجرام، وبيوريك إعلاناتنا ليها علاقة باللي شفته. مش بنبعتله اسمك ولا تليفونك ولا إيميلك."
                : "— only if you accept cookies: measures our Facebook and Instagram ads and shows you our ads related to what you viewed. We never send it your name, phone or email."}
            </Bullet>
          </ul>
          <Body isAr={isAr}>
            {isAr
              ? "كل مقدم خدمة من دول عنده سياسة خصوصية خاصة بيه — ممكن تراجعها على موقعه الرسمي."
              : "Each of these providers has its own privacy policy — you can review each on their official site."}
          </Body>
        </Section>

        <Section title={isAr ? "حقوقك في بياناتك" : "Your data rights"}>
          <Body isAr={isAr}>
            {isAr
              ? "تحت قانون حماية البيانات الشخصية المصري (رقم 151 لسنة 2020)، ليك الحقوق دي:"
              : "Under Egypt's Personal Data Protection Law (151/2020), you have the following rights:"}
          </Body>
          <ul className="space-y-2">
            <Bullet isAr={isAr}>
              <strong>
                {isAr ? "حق الاطلاع: " : "Right of access: "}
              </strong>
              {isAr
                ? "تعرف إيه البيانات اللي عندنا عنك."
                : "Know what data we hold about you."}
            </Bullet>
            <Bullet isAr={isAr}>
              <strong>
                {isAr ? "حق التصحيح: " : "Right to correct: "}
              </strong>
              {isAr
                ? "تعدّل أي بيانات غلط."
                : "Fix any incorrect data."}
            </Bullet>
            <Bullet isAr={isAr}>
              <strong>
                {isAr ? "حق الحذف: " : "Right to erasure: "}
              </strong>
              {isAr
                ? "تطلب حذف حسابك وكل بياناتك — إلا في الحالات اللي القانون بيطلبنا نحتفظ بها (زي الفواتير للأغراض الضريبية)."
                : "Request deletion of your account and all data — except records the law requires us to keep (like invoices for tax purposes)."}
            </Bullet>
            <Bullet isAr={isAr}>
              <strong>
                {isAr ? "حق الاعتراض: " : "Right to object: "}
              </strong>
              {isAr
                ? "توقف الرسائل التسويقية في أي وقت — كل newsletter فيها لينك واضح للإلغاء."
                : "Stop marketing messages any time — every newsletter includes an unsubscribe link."}
            </Bullet>
            <Bullet isAr={isAr}>
              <strong>
                {isAr ? "حق نقل البيانات: " : "Right to portability: "}
              </strong>
              {isAr
                ? "تطلب نسخة من بياناتك بصيغة قابلة للقراءة."
                : "Request a copy of your data in a portable format."}
            </Bullet>
          </ul>
          <Body isAr={isAr}>
            {isAr ? (
              <>
                لتفعيل أي حق من دول، ابعتلنا على{" "}
                <a
                  href="mailto:miladmarco68@gmail.com"
                  className="text-[var(--color-accent-dark)] underline-offset-4 hover:underline"
                >
                  miladmarco68@gmail.com
                </a>{" "}
                أو من خلال{" "}
                <Link
                  href={`/${locale}/contact`}
                  className="text-[var(--color-accent-dark)] underline-offset-4 hover:underline"
                >
                  صفحة التواصل
                </Link>
                . هنرد خلال 7 أيام عمل.
              </>
            ) : (
              <>
                To exercise any of these rights, email us at{" "}
                <a
                  href="mailto:miladmarco68@gmail.com"
                  className="text-[var(--color-accent-dark)] underline-offset-4 hover:underline"
                >
                  miladmarco68@gmail.com
                </a>{" "}
                or use our{" "}
                <Link
                  href={`/${locale}/contact`}
                  className="text-[var(--color-accent-dark)] underline-offset-4 hover:underline"
                >
                  contact page
                </Link>
                . We reply within 7 business days.
              </>
            )}
          </Body>
        </Section>

        <Section title={isAr ? "مدة الاحتفاظ بالبيانات" : "How long we keep it"}>
          <Body isAr={isAr}>
            {isAr
              ? "بنحتفظ بالبيانات بس للمدة الضرورية:"
              : "We keep data only as long as strictly necessary:"}
          </Body>
          <ul className="space-y-2">
            <Bullet isAr={isAr}>
              {isAr
                ? "بيانات الحساب: لحد ما تحذف حسابك بنفسك أو تطلب حذفها."
                : "Account data: until you delete your account or request deletion."}
            </Bullet>
            <Bullet isAr={isAr}>
              {isAr
                ? "بيانات الطلبات والفواتير: 5 سنوات — مطلوبة قانونياً للأغراض الضريبية."
                : "Order and invoice records: 5 years — legally required for tax purposes."}
            </Bullet>
            <Bullet isAr={isAr}>
              {isAr
                ? "بيانات الـ newsletter: لحد ما تلغي الاشتراك."
                : "Newsletter data: until you unsubscribe."}
            </Bullet>
            <Bullet isAr={isAr}>
              {isAr
                ? "التقييمات: بتفضل معروضة على الموقع كجزء من محتوى المنتج، إلا لو طلبت حذفها."
                : "Reviews: remain displayed on the site as part of product content, unless you request removal."}
            </Bullet>
          </ul>
        </Section>

          <Section title={isAr ? "الكوكيز والتحليلات" : "Cookies and analytics"}>
            <Body isAr={isAr}>
              {isAr
                ? "الكوكيز الأساسية بتشتغل دايماً لأن الموقع مش هيشتغل من غيرها: تسجيل الدخول، لغة الموقع، ومحتويات عربة التسوّق."
                : "Essential cookies always run, because the site does not work without them: login sessions, language preference, and shopping cart contents."}
            </Body>
            <Body isAr={isAr}>
              {isAr
                ? "وبنستخدم كمان كوكيز تحليلات خاصة بينا إحنا، وكوكيز Google Analytics وMeta (فيسبوك وإنستجرام). ولا واحدة فيهم بتشتغل غير لما توافق، وأول ما تفتح الموقع بنسألك."
                : "We also use our own analytics cookies, plus cookies from Google Analytics and Meta (Facebook and Instagram). None of them run until you agree, and we ask the first time you visit."}
            </Body>
            <Body isAr={isAr}>
              {isAr
                ? "لو مجاوبتش أو قلت لأ، بنعدّ الزيارة بشكل مجهول بس، من غير كوكيز ومن غير ما نخزّن أي حاجة على جهازك: الصفحات اللي اتفتحت، الموقع اللي جيت منه، نوع الجهاز، والدولة. مش بنسجّل عنوان الـ IP، ومفيش أي رقم يربط الزيارة دي بزيارة تانية — الربط الوحيد هو رقم عشوائي بيعيش في الصفحة المفتوحة ويختفي أول ما تقفلها. عشان كده مستحيل نعرف إن نفس الشخص رجع."
                : "If you don't answer, or you decline, we only count the visit anonymously, with no cookies and nothing stored on your device: which pages were opened, the site you came from, the device type and the country. We do not record your IP address, and nothing links this visit to any other — the only link is a random number that lives in the open page and disappears when you close it, so we can never tell that the same person came back."}
            </Body>
            <Bullet isAr={isAr}>
              {isAr
                ? "mm_vid — رقم عشوائي بيفضل ١٢ شهر، بيخلينا نعرف إن دي نفس الزيارة مش زيارة جديدة. مش مربوط باسمك ولا تليفونك ولا حسابك."
                : "mm_vid — a random id kept for 12 months so a return visit isn't counted as a new one. It is not linked to your name, phone, or account."}
            </Bullet>
            <Bullet isAr={isAr}>
              {isAr
                ? "mm_sid — رقم عشوائي للجلسة الواحدة، بينتهي بعد ٣٠ دقيقة من عدم النشاط."
                : "mm_sid — a random per-session id that expires after 30 minutes of inactivity."}
            </Bullet>
            <Bullet isAr={isAr}>
              {isAr
                ? "mm_consent — بيحفظ قرارك (موافق أو لأ) عشان منسألكش كل مرة."
                : "mm_consent — remembers your answer so we don't ask again."}
            </Bullet>
            <Body isAr={isAr}>
              {isAr
                ? "لما توافق، بنسجّل: الصفحات اللي بتفتحها، الكلمات اللي بتدوّر بيها، والمنتجات اللي بتفتحها. بنشيل أرقام التليفونات والإيميلات من كلمات البحث قبل ما نخزّنها. بنحتفظ بالتفاصيل دي ٩٠ يوم، وبأرقام مجمّعة من غير تفاصيل بعد كده."
                : "When you agree, we record which pages you open, what you search for, and which products you view. Phone numbers and email addresses are stripped from search terms before they are stored. These details are kept for 90 days, and only aggregate counts after that."}
            </Body>
            <Body isAr={isAr}>
              {isAr
                ? "التحليلات دي بتاعتنا إحنا وبتتخزن في قاعدة بياناتنا، ومش بنبيعها ولا بنشاركها مع حد."
                : "This analytics is our own, stored in our own database. We don't sell it or share it with anyone."}
            </Body>
            <Body isAr={isAr}>
              {isAr
                ? "ولو وافقت، كمان بنشغّل Google Analytics (من Google) وMeta Pixel (من Meta، صاحبة فيسبوك وإنستجرام). بيستلموا: الصفحات والمنتجات اللي بتفتحها، اللي بتضيفه للسلة، بداية الطلب، والطلب نفسه (رقمه وقيمته بالجنيه)، والضغط على زرار واتساب، ومعاهم نوع الجهاز والمتصفح وعنوان الـ IP اللي بيوصلهم مع أي زيارة. بنستخدمهم عشان نعرف الزباين جايين منين، ونقيس إعلاناتنا، وMeta بتستخدمهم كمان عشان توريك إعلانات بتاعتنا ليها علاقة باللي شفته. مش بنبعتلهم اسمك ولا تليفونك ولا إيميلك ولا عنوانك. وكل شركة فيهم بتتعامل مع البيانات دي حسب سياسة الخصوصية بتاعتها."
                : "If you agree, we also run Google Analytics (by Google) and the Meta Pixel (by Meta, which owns Facebook and Instagram). They receive the pages and products you open, what you add to the cart, when you start checkout, the order itself (its number and value in EGP) and taps on the WhatsApp button, along with your device type, browser and the IP address any visit reaches them from. We use them to see where visitors come from and to measure our ads, and Meta also uses them to show you our ads related to what you looked at. We never send them your name, phone, email or address. Each company handles this data under its own privacy policy."}
            </Body>
            <Bullet isAr={isAr}>
              {isAr
                ? "_ga و _ga_… — كوكيز Google Analytics، بتفضل لحد سنتين، وبتخليها تعرف إن دي نفس الزيارة."
                : "_ga and _ga_… — Google Analytics cookies, kept for up to two years, so it can tell a return visit apart."}
            </Bullet>
            <Bullet isAr={isAr}>
              {isAr
                ? "_fbp — كوكي Meta Pixel، بتفضل ٣ شهور، وبتربط زيارتك بالإعلانات اللي شفتها على فيسبوك وإنستجرام."
                : "_fbp — the Meta Pixel cookie, kept for three months, linking your visit to ads you saw on Facebook and Instagram."}
            </Bullet>
            <Body isAr={isAr}>
              {isAr
                ? "لو رفضت أو ما ردّتش، ولا Google Analytics ولا Meta Pixel بيتحمّلوا في الصفحة خالص."
                : "If you decline or don't answer, neither Google Analytics nor the Meta Pixel is loaded on the page at all."}
            </Body>
            <Body isAr={isAr}>
              {isAr
                ? "تقدر توقفها كلها في أي وقت، بما فيها Google Analytics وMeta Pixel والعدّ المجهول، من رابط «إيقاف التحليلات» الموجود تحت في كل صفحة، أو من هنا. وكمان لو متصفحك بيبعت إشارة Global Privacy Control، مش بنعدّ زيارتك خالص ومش بنحمّل ولا أداة منهم."
                : "You can turn all of it off at any time, including Google Analytics, the Meta Pixel and the anonymous count, from the “Turn off analytics” link in the footer of every page, or here. And if your browser sends the Global Privacy Control signal, your visit is not counted at all and none of these tools is loaded."}
            </Body>
            <p className="mt-2">
              {/* Route handler, so a plain anchor. It clears mm_vid and mm_sid
                  and records the refusal, and it must keep working: this is the
                  mechanism the paragraph above promises. */}
              <a
                href={`/api/privacy/opt-out?locale=${locale}`}
                className="font-semibold text-[var(--color-primary)] underline underline-offset-4"
              >
                {isAr ? "إيقاف تحليلات الموقع دلوقتي" : "Turn off site analytics now"}
              </a>
            </p>
          </Section>

        <Section title={isAr ? "أمان بياناتك" : "Data security"}>
          <Body isAr={isAr}>
            {isAr
              ? "بياناتك بتنتقل عبر اتصال مشفّر (HTTPS) وبتتخزن في قواعد بيانات آمنة عند Supabase مع Row-Level Security. الوصول للـ admin panel محدود ومحمي بمصادقة صارمة."
              : "Your data travels over encrypted HTTPS and is stored in Supabase's secure databases with Row-Level Security enabled. Admin panel access is restricted and protected by strict authentication."}
          </Body>
          <Body isAr={isAr}>
            {isAr
              ? "لو حصل أي اختراق للبيانات (لا سمح الله)، هنبلّغك في خلال 72 ساعة حسب متطلبات القانون."
              : "In the unlikely event of a data breach, we'll notify affected users within 72 hours as required by law."}
          </Body>
        </Section>

        <Section title={isAr ? "الأطفال" : "Children"}>
          <Body isAr={isAr}>
            {isAr
              ? "الموقع مش موجّه للأطفال تحت 16 سنة، ومش بنجمع بيانات منهم عن قصد. لو كنت ولي أمر واكتشفت إن طفلك سجّل بيانات، تواصل معانا وهنحذفها."
              : "This site is not intended for children under 16. We don't knowingly collect data from them. If you're a parent and discover your child submitted data, contact us and we'll delete it."}
          </Body>
        </Section>

        <Section title={isAr ? "تعديلات على السياسة" : "Changes to this policy"}>
          <Body isAr={isAr}>
            {isAr
              ? "لو عدّلنا في السياسة دي، هنحدث تاريخ 'آخر تحديث' في أعلى الصفحة. التعديلات الجوهرية بنبلّغ بيها المشتركين على الإيميل."
              : "If we update this policy, we'll change the 'last updated' date at the top. Material changes are announced to subscribers by email."}
          </Body>
        </Section>

        <Section title={isAr ? "تواصل معنا في أي سؤال" : "Contact us with any question"}>
          <Body isAr={isAr}>
            {isAr ? (
              <>
                لأي سؤال عن بياناتك أو ممارسة حقوقك، تواصل مع:{" "}
                <a
                  href="mailto:miladmarco68@gmail.com"
                  className="text-[var(--color-accent-dark)] underline-offset-4 hover:underline"
                >
                  miladmarco68@gmail.com
                </a>
                {" — "}
                ماركو ميلاد (مسؤول حماية البيانات في M.M Bags).
              </>
            ) : (
              <>
                For any question about your data or to exercise your rights,
                contact:{" "}
                <a
                  href="mailto:miladmarco68@gmail.com"
                  className="text-[var(--color-accent-dark)] underline-offset-4 hover:underline"
                >
                  miladmarco68@gmail.com
                </a>
                {" — "}
                Marco Milad (Data Protection Officer at M.M Bags).
              </>
            )}
          </Body>
        </Section>

        <RelatedLinks
          isAr={isAr}
          items={[
            {
              href: `/${locale}/terms-of-service`,
              ar: "شروط الاستخدام",
              en: "Terms of service",
            },
            {
              href: `/${locale}/refund-policy`,
              ar: "سياسة الإرجاع والاسترداد",
              en: "Refund & Return Policy",
            },
            {
              href: `/${locale}/shipping-policy`,
              ar: "سياسة الشحن",
              en: "Shipping policy",
            },
            {
              href: `/${locale}/contact`,
              ar: "تواصل معنا",
              en: "Contact us",
            },
          ]}
        />
      </div>
    </article>
  );
}
