import type { CollectionSeo } from "@/lib/seo/collection-seo";
import { FREE_SHIPPING_FROM } from "@/lib/checkout/schema";
import { FAST_AREA_AR } from "@/lib/shipping/shared";
import { faqSchema } from "@/lib/seo/jsonld";
import { JsonLd } from "@/components/seo/JsonLd";
import { RelatedLinks } from "@/components/policy/PolicyComponents";

/**
 * "عن …" under a collection's products: a short intro, the questions buyers
 * ask about this range, and links to the guides. Arabic pages only (the copy
 * lives in lib/seo/collection-seo.ts). The FAQ JSON-LD is built from the
 * questions shown, so the markup can't drift from the page.
 */

/** Asked on every collection; the numbers come from the checkout and shipping constants. */
const SHARED_FAQ_AR: readonly { q: string; a: string }[] = [
  {
    q: "التوصيل بياخد قد إيه والدفع إزاي؟",
    a: `عندنا مركز توزيع في القاهرة، فبنوصّل ${FAST_AREA_AR} في نفس اليوم من تأكيد الطلب، وباقي المحافظات خلال يوم أو اتنين. أسعار الشحن بسيطة ومن غير رسوم تحصيل، والشحن مجاني لأي طلب من ${FREE_SHIPPING_FROM} ج.م. الدفع عند الاستلام أو InstaPay.`,
  },
  {
    q: "لو الشنطة فيها مشكلة أعمل إيه؟",
    a: "عندك 14 يوم من الاستلام ترجعها أو تبدّلها لو بحالتها الأصلية ومعاها الفاتورة، وكل شنطة عليها ضمان سنة ضد عيوب الصناعة: العجل والإيد والسوستة والجسم.",
  },
];

export function CollectionAbout({ name, seo }: { name: string; seo: CollectionSeo }) {
  const intro = seo.introAr ?? [];
  const faq = [...(seo.faqAr ?? []), ...SHARED_FAQ_AR];
  const links = seo.linksAr ?? [];
  if (intro.length === 0 && (seo.faqAr ?? []).length === 0 && links.length === 0) return null;

  return (
    <section dir="rtl" className="mx-auto max-w-3xl space-y-8 px-4 pb-14 md:px-6 md:pb-20">
      <JsonLd data={faqSchema(faq.map((f) => ({ question: f.q, answer: f.a })))} />
      {intro.length > 0 && (
        <div className="space-y-3">
          <h2 className="font-serif text-xl text-[var(--color-text)] md:text-2xl">عن {name}</h2>
          {intro.map((p) => (
            <p key={p} className="text-[15px] leading-7 text-[var(--color-text)]">
              {p}
            </p>
          ))}
        </div>
      )}

      <div className="space-y-3">
        <h2 className="font-serif text-xl text-[var(--color-text)] md:text-2xl">أسئلة شائعة</h2>
        <div className="divide-y divide-[var(--color-border)] rounded-2xl border border-[var(--color-border)]">
          {faq.map((f) => (
            <details key={f.q} className="group px-5 py-4">
              <summary className="cursor-pointer list-none text-[15px] font-semibold text-[var(--color-text)] [&::-webkit-details-marker]:hidden">
                <span className="flex items-start justify-between gap-3">
                  <span>{f.q}</span>
                  <span aria-hidden className="text-[var(--color-accent-dark)] transition group-open:rotate-45">
                    +
                  </span>
                </span>
              </summary>
              <p className="mt-2 text-[15px] leading-7 text-[var(--color-text-secondary)]">{f.a}</p>
            </details>
          ))}
        </div>
      </div>

      {links.length > 0 && (
        <RelatedLinks
          isAr
          items={links.map((l) => ({ href: `/ar${l.href}`, ar: l.label, en: l.label }))}
        />
      )}
    </section>
  );
}
