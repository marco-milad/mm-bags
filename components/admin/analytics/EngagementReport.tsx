import Link from "next/link";
import type { Engagement } from "@/lib/admin/analytics";
import { aiAssistantName } from "@/lib/analytics/ai-sources";
import { channelLabel } from "@/lib/analytics/channel-labels";
import { pct } from "@/lib/analytics/paths";

/**
 * Two questions the other reports can't answer: who arrives from ChatGPT and
 * friends (and what they do next), and who opens a WhatsApp chat instead of
 * ordering on the site. Counts every visit, consented or anonymous. Server
 * component; hidden until migration 0033 has run and there is data.
 */
export function EngagementReport({ data, isAr }: { data: Engagement; isAr: boolean }) {
  if (data.visits === 0) return null;
  const n = (v: number) => v.toLocaleString(isAr ? "ar-EG" : "en-US");
  const ai = mergeAssistants(data.aiSources, isAr);
  const aiVisits = ai.reduce((s, r) => s + r.visits, 0);
  const aiShare = pct(aiVisits, data.visits);
  const waShare = pct(data.waVisits, data.visits);
  const th = "px-3 py-2 text-start text-[11px] font-semibold text-[var(--color-text-secondary)]";
  const td = "px-3 py-2 text-xs text-[var(--color-text)]";

  return (
    <section className="space-y-3">
      <div>
        <h2 className="text-sm font-semibold text-[var(--color-text)]">
          {isAr ? "الذكاء الاصطناعي والواتساب" : "AI assistants and WhatsApp"}
        </h2>
        <p className="mt-0.5 text-xs text-[var(--color-text-secondary)]">
          {isAr
            ? "مين جالك من ChatGPT وغيره وعمل إيه، وكام زيارة فتحت واتساب. بيشمل كل الزيارات، حتى اللي رفضوا الكوكيز. الشراء بيتعدّ للي وافقوا بس، فالرقم الحقيقي ممكن يكون أعلى."
            : "Who came from ChatGPT and similar and what they did, and how many visits opened WhatsApp. Covers all visits, including declined cookies. Purchases count consented visits only, so the real number may be higher."}
        </p>
      </div>

      <div className="grid gap-3 lg:grid-cols-2 [&>*]:min-w-0">
        <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] p-4">
          <p className="text-xs text-[var(--color-text-secondary)]">
            {isAr ? "زيارات من الذكاء الاصطناعي" : "Visits from AI assistants"}
          </p>
          <p className="mt-1 font-mono text-2xl font-semibold text-[var(--color-text)]">{n(aiVisits)}</p>
          <p className="mt-1 text-[11px] text-[var(--color-text-secondary)]">
            {aiShare === null ? "—" : isAr ? `${n(aiShare)}٪ من كل الزيارات` : `${aiShare}% of all visits`}
          </p>
          {ai.length > 0 && (
            <div className="mt-3 overflow-x-auto">
              <table className="w-full min-w-[420px]">
                <thead>
                  <tr className="border-b border-[var(--color-border)]">
                    <th className={th}>{isAr ? "المصدر" : "Source"}</th>
                    <th className={th}>{isAr ? "زيارات" : "Visits"}</th>
                    <th className={th}>{isAr ? "فتحوا منتج" : "Viewed"}</th>
                    <th className={th}>{isAr ? "السلة" : "Cart"}</th>
                    <th className={th}>{isAr ? "واتساب" : "WhatsApp"}</th>
                    <th className={th}>{isAr ? "اشتروا" : "Bought"}</th>
                  </tr>
                </thead>
                <tbody>
                  {ai.map((r) => (
                    <tr key={r.name} className="border-b border-[var(--color-border)] last:border-0">
                      <td className={td}>{r.name}</td>
                      <td className={`${td} font-mono`}>{n(r.visits)}</td>
                      <td className={`${td} font-mono`}>{n(r.viewed)}</td>
                      <td className={`${td} font-mono`}>{n(r.carted)}</td>
                      <td className={`${td} font-mono`}>{n(r.chatted)}</td>
                      <td className={`${td} font-mono`}>{n(r.purchased)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {data.aiPages.length > 0 && (
            <List
              title={isAr ? "أكتر صفحات بيبعتهم ليها" : "Pages they land on"}
              rows={data.aiPages.map((p) => ({ label: p.page, value: p.visits, ltr: true }))}
              n={n}
            />
          )}
        </div>

        <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] p-4">
          <p className="text-xs text-[var(--color-text-secondary)]">
            {isAr ? "زيارات فتحت واتساب" : "Visits that opened WhatsApp"}
          </p>
          <p className="mt-1 font-mono text-2xl font-semibold text-[var(--color-text)]">{n(data.waVisits)}</p>
          <p className="mt-1 text-[11px] text-[var(--color-text-secondary)]">
            {waShare === null
              ? "—"
              : isAr
                ? `${n(waShare)}٪ من كل الزيارات · ${n(data.waClicks)} ضغطة`
                : `${waShare}% of all visits · ${n(data.waClicks)} taps`}
          </p>
          {data.waClicks === 0 ? (
            <p className="mt-3 text-xs text-[var(--color-text-secondary)]">
              {isAr ? "مفيش ضغطات في الفترة دي. العدّ بدأ من ديسمبر ٢٠٢٦." : "No taps in this period. Counting started in December 2026."}
            </p>
          ) : (
            <>
              <List
                title={isAr ? "من أنهي زرار" : "Which button"}
                rows={data.waPlacements.map((p) => ({ label: placementLabel(p.placement, isAr), value: p.clicks }))}
                n={n}
              />
              {data.waProducts.length > 0 && (
                <List
                  title={isAr ? "بيسألوا عن أنهي منتج" : "Products they ask about"}
                  rows={data.waProducts.map((p) => ({
                    label: isAr ? p.name_ar : p.name_en,
                    value: p.clicks,
                    href: `/${isAr ? "ar" : "en"}/products/${p.slug}`,
                  }))}
                  n={n}
                />
              )}
              <List
                title={isAr ? "جايين منين" : "Where they came from"}
                rows={data.waChannels.map((c) => ({ label: channelLabel(c.channel, isAr), value: c.visits }))}
                n={n}
              />
            </>
          )}
        </div>
      </div>
    </section>
  );
}

type AiRow = Engagement["aiSources"][number];

/** chatgpt.com and chat.openai.com are one assistant to the reader. */
function mergeAssistants(rows: ReadonlyArray<AiRow>, isAr: boolean) {
  const out = new Map<string, Omit<AiRow, "source"> & { name: string }>();
  for (const r of rows) {
    const name = aiAssistantName(r.source) ?? (isAr ? "غير ذلك" : "Other");
    const cur = out.get(name) ?? { name, visits: 0, viewed: 0, carted: 0, chatted: 0, purchased: 0 };
    cur.visits += r.visits;
    cur.viewed += r.viewed;
    cur.carted += r.carted;
    cur.chatted += r.chatted;
    cur.purchased += r.purchased;
    out.set(name, cur);
  }
  return [...out.values()].sort((a, b) => b.visits - a.visits);
}

const PLACEMENTS: Record<string, { ar: string; en: string }> = {
  fab: { ar: "الزرار الأخضر العائم", en: "Floating button" },
  product: { ar: "صفحة المنتج", en: "Product page" },
  catalog: { ar: "صفحة المنتجات", en: "Catalogue" },
  home_hero: { ar: "الصفحة الرئيسية", en: "Home page" },
  footer: { ar: "آخر الصفحة", en: "Footer" },
  menu: { ar: "القايمة", en: "Menu" },
  faq: { ar: "الأسئلة الشائعة", en: "FAQ" },
  contact: { ar: "تواصل معنا", en: "Contact page" },
  order: { ar: "بعد الطلب", en: "Order confirmation" },
  tracking: { ar: "متابعة الطلب", en: "Order tracking" },
  instapay: { ar: "إيصال InstaPay", en: "InstaPay receipt" },
  policy: { ar: "صفحات السياسات", en: "Policy pages" },
};

function placementLabel(id: string, isAr: boolean): string {
  const l = PLACEMENTS[id];
  return l ? (isAr ? l.ar : l.en) : id;
}

function List({
  title,
  rows,
  n,
}: {
  title: string;
  rows: { label: string; value: number; href?: string; ltr?: boolean }[];
  n: (v: number) => string;
}) {
  return (
    <div className="mt-4">
      <p className="text-[11px] font-semibold text-[var(--color-text-secondary)]">{title}</p>
      <ul className="mt-1.5 space-y-1">
        {rows.map((r) => (
          <li key={r.label} className="flex items-center justify-between gap-3 text-xs">
            <span dir={r.ltr ? "ltr" : undefined} className="min-w-0 truncate text-[var(--color-text)]">
              {r.href ? (
                <Link href={r.href} className="underline-offset-4 hover:underline">
                  {r.label}
                </Link>
              ) : (
                r.label
              )}
            </span>
            <span className="shrink-0 font-mono text-[var(--color-text-secondary)]">{n(r.value)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
