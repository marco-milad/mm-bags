import type { Metadata } from "next";
import { Clock, Mail, MessageCircle, Phone, Share2 } from "lucide-react";
import { notFound } from "next/navigation";
import { hasLocale } from "@/lib/i18n-config";
import { WhatsAppLink } from "@/components/analytics/WhatsAppLink";
import { ContactForm } from "@/components/contact/ContactForm";
import { localeAlternates, SOCIAL_PROFILES } from "@/lib/seo/site";

// Static with hourly ISR. These pages fetch nothing of their own; the only
// per-request data in the tree is the [locale] layout's navigation, which is
// now read through the cookie-free public client. An hour bounds how stale
// the mega-menu can get, since the Step 5B invalidation helpers target the
// catalogue routes rather than the content pages.
export const revalidate = 3600;

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/contact">): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(locale)) return {};
  const isAr = locale === "ar";
  return {
    title: isAr ? "تواصل معنا" : "Contact us",
    description: isAr
      ? "تواصل مع M.M Bags: WhatsApp، البريد الإلكتروني، وحسابات السوشيال ميديا. هنرد عليك خلال 24 ساعة."
      : "Get in touch with M.M Bags via WhatsApp, email, or social. We respond within 24 hours.",
    alternates: localeAlternates("/contact", locale),
  };
}

export default async function ContactPage({ params }: PageProps<"/[locale]">) {
  const { locale } = await params;
  if (!hasLocale(locale)) notFound();
  const isRTL = locale === "ar";

  // Same WhatsApp number as the FAB / Mobile menu — env-driven so it stays
  // in lockstep across the site.
  const waNumber = (
    process.env.NEXT_PUBLIC_WHATSAPP_NUMBER ?? "+201229749608"
  ).replace(/[^\d]/g, "");
  const waMessage = isRTL
    ? "أهلاً ماركو، عايز أتواصل بخصوص M.M Bags."
    : "Hi Marco, I'd like to get in touch about M.M Bags.";
  const waHref = `https://wa.me/${waNumber}?text=${encodeURIComponent(waMessage)}`;

  return (
    <div className="bg-[var(--color-bg)]">
      {/* Hero */}
      <header className="mx-auto max-w-3xl px-4 pt-14 pb-8 text-center md:px-6 md:pt-20 md:pb-12">
        <p className="font-mono text-[11px] uppercase tracking-[0.3em] text-[var(--color-accent-dark)]">
          {isRTL ? "تواصل معنا" : "Contact"}
        </p>
        <h1 className="mt-4 font-serif text-4xl text-[var(--color-text)] md:text-5xl">
          {isRTL ? "تواصل معنا" : "Get in Touch"}
        </h1>
        <p className="mt-3 text-sm text-[var(--color-text-secondary)] md:text-base">
          {isRTL
            ? "اي سؤال، استفسار، أو ملاحظة — هنرد عليك خلال 24 ساعة."
            : "Any question, request, or feedback — we'll get back within 24 hours."}
        </p>
      </header>

      {/* Contact methods */}
      <section className="mx-auto grid max-w-5xl gap-4 px-4 pb-10 md:grid-cols-3 md:px-6">
        <MethodCard
          Icon={MessageCircle}
          title={isRTL ? "WhatsApp" : "WhatsApp"}
          value={isRTL ? "ابعتلنا رسالة" : "Send us a message"}
          href={waHref}
          whatsapp
        />
        <MethodCard
          Icon={Mail}
          title={isRTL ? "البريد الإلكتروني" : "Email"}
          value="miladmarco68@gmail.com"
          href="mailto:miladmarco68@gmail.com"
        />
        {SOCIAL_PROFILES.length > 0 ? (
          <MethodCard
            Icon={Share2}
            title={isRTL ? "السوشيال ميديا" : "Social"}
            value={SOCIAL_PROFILES.map((p) => p.handle).join(" · ")}
            social={SOCIAL_PROFILES.map((p) => ({
              href: p.url,
              label: p.network === "tiktok" ? "TikTok" : p.network === "facebook" ? "Facebook" : "Instagram",
            }))}
          />
        ) : (
          // No social accounts yet (lib/seo/site.ts): a phone call instead.
          <MethodCard
            Icon={Phone}
            title={isRTL ? "اتصل بينا" : "Call us"}
            value={`+${waNumber}`}
            href={`tel:+${waNumber}`}
          />
        )}
      </section>

      {/* Form + business hours */}
      <section className="mx-auto grid max-w-5xl gap-10 px-4 pb-20 md:grid-cols-[1fr_280px] md:gap-12 md:px-6">
        <div>
          <h2 className="mb-1 font-serif text-2xl text-[var(--color-text)]">
            {isRTL ? "ابعتلنا رسالة" : "Send us a message"}
          </h2>
          <p className="mb-6 text-sm text-[var(--color-text-secondary)]">
            {isRTL
              ? "املأ الفورم وهنوصلك على الإيميل في أسرع وقت."
              : "Fill out the form and we'll get back to you via email."}
          </p>
          <ContactForm locale={locale} />
        </div>

        <aside className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6 md:sticky md:top-24 md:self-start">
          {/* Business hours */}
          <div className="mb-3 flex items-center gap-2 text-[var(--color-text)]">
            <Clock className="h-4 w-4 text-[var(--color-accent-dark)]" />
            <p className="font-mono text-[11px] uppercase tracking-[0.3em]">
              {isRTL ? "ساعات العمل" : "Business hours"}
            </p>
          </div>
          <p className="text-sm text-[var(--color-text)]">
            {isRTL ? "يومياً" : "Daily"}
          </p>
          <p className="font-mono text-sm text-[var(--color-text-secondary)]">
            {isRTL ? "11 ص – 10 م" : "11 AM – 10 PM"}
          </p>

          {/* Physical branches — trust anchor + drives foot traffic
              for Sohag customers who prefer buying in person. Both
              addresses match the Footer and Terms of Service. */}
          <div className="mt-6 border-t border-[var(--color-border)] pt-4">
            <p className="mb-2 font-mono text-[11px] uppercase tracking-[0.3em] text-[var(--color-text)]">
              {isRTL ? "فروعنا" : "Our branches"}
            </p>
            <ul className="space-y-1.5 text-sm text-[var(--color-text-secondary)]">
              <li>
                {isRTL
                  ? "سوهاج – طما – شارع الشهداء"
                  : "Sohag – Tama – Shohada Street"}
              </li>
              <li>
                {isRTL
                  ? "سوهاج – طما – شارع العزراء"
                  : "Sohag – Tama – Al-Ozraa Street"}
              </li>
            </ul>
          </div>

          <p className="mt-4 text-xs text-[var(--color-text-secondary)]">
            {isRTL
              ? "رسائل واتساب بنرد عليها على مدار الساعة."
              : "WhatsApp messages are handled around the clock."}
          </p>
        </aside>
      </section>
    </div>
  );
}

type SocialLink = { href: string; label: string };

function MethodCard({
  Icon,
  title,
  value,
  href,
  whatsapp,
  social,
}: {
  Icon: typeof Mail;
  title: string;
  value: string;
  href?: string;
  /** The store's WhatsApp chat: opens in a new tab and the tap is counted. */
  whatsapp?: boolean;
  social?: SocialLink[];
}) {
  // Either a single linked card OR a card with multiple social links.
  const cardCls =
    "group block rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-6 transition hover:border-[var(--color-accent)] hover:shadow-md";

  const inner = (
    <>
      <span className="mb-4 inline-flex h-11 w-11 items-center justify-center rounded-full bg-[var(--color-accent)]/15 text-[var(--color-accent-dark)] transition group-hover:bg-[var(--color-accent)] group-hover:text-[var(--color-primary)]">
        <Icon className="h-5 w-5" />
      </span>
      <p className="font-mono text-[11px] uppercase tracking-[0.3em] text-[var(--color-text-secondary)]">
        {title}
      </p>
      <p className="mt-1 font-medium text-[var(--color-text)]">{value}</p>
    </>
  );

  if (social) {
    return (
      <div className={cardCls}>
        {inner}
        <ul className="mt-3 flex flex-wrap gap-2">
          {social.map((s) => (
            <li key={s.href}>
              <a
                href={s.href}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center rounded-full border border-[var(--color-border)] px-3 py-1 text-xs font-medium text-[var(--color-text)] transition hover:border-[var(--color-accent)] hover:bg-[var(--color-bg)]"
              >
                {s.label}
              </a>
            </li>
          ))}
        </ul>
      </div>
    );
  }

  if (whatsapp && href) {
    return (
      <WhatsAppLink placement="contact" href={href} className={cardCls}>
        {inner}
      </WhatsAppLink>
    );
  }

  return (
    <a href={href} className={cardCls}>
      {inner}
    </a>
  );
}
