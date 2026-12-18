import Link from "next/link";
import { Plus } from "lucide-react";
import { requireAdmin } from "@/lib/admin/auth";
import { getAdminLocale } from "@/lib/admin/locale";
import { listCouponRequests } from "@/lib/queries/admin-coupons";
import { COUPON_REPLY_HOURS, FIRST_ORDER_PERCENT_OFF } from "@/lib/coupons/code";
import {
  COUPON_REQUEST_STATES,
  RequestStateBadge,
  requestStateLabel,
} from "@/components/admin/coupons/RequestState";
import { TimeLeft } from "@/components/admin/orders/LateConfirmation";
import { EnableDesktopAlerts } from "@/components/admin/orders/NewOrderAlert";

export const dynamic = "force-dynamic";

/** /admin/coupons — everyone who asked for the first-order discount, and the codes the owner made himself. */
export default async function CouponRequestsPage({ searchParams }: PageProps<"/admin/coupons">) {
  await requireAdmin(["admin", "manager"]);
  const isAr = (await getAdminLocale()) === "ar";
  const sp = await searchParams;
  const q = typeof sp?.q === "string" ? sp.q : undefined;
  const state = COUPON_REQUEST_STATES.find((s) => s === sp?.state);
  const requests = await listCouponRequests({ q, state });

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl text-[var(--color-text)]">
            {isAr ? "كوبونات الخصم" : "Discount coupons"}
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-[var(--color-text-secondary)]">
            {isAr
              ? `كل اللي طلبوا خصم ${FIRST_ORDER_PERCENT_OFF}% على أول طلب، والأكواد اللي عملتها بإيدك. افتح الطلب، وافق عليه، وابعت الكود على واتساب. العميل مستني ردك خلال ${COUPON_REPLY_HOURS} ساعة.`
              : `Everyone who asked for ${FIRST_ORDER_PERCENT_OFF}% off their first order, and the codes you made yourself. Open a request, approve it and send the code on WhatsApp. Customers expect a reply within ${COUPON_REPLY_HOURS} hours.`}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Link
            href="/admin/coupons/new"
            className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[var(--color-primary)] px-5 text-sm font-semibold text-white transition hover:bg-[var(--color-primary-light)]"
          >
            <Plus className="h-4 w-4" />
            {isAr ? "كوبون جديد" : "New code"}
          </Link>
          <EnableDesktopAlerts isAr={isAr} />
        </div>
      </header>

      <form
        action="/admin/coupons"
        className="flex flex-wrap items-end gap-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] p-3"
      >
        <label className="text-xs">
          <span className="mb-1 block text-[var(--color-text-secondary)]">
            {isAr ? "رقم الموبايل" : "Mobile number"}
          </span>
          <input
            name="q"
            type="search"
            inputMode="tel"
            dir="ltr"
            defaultValue={q ?? ""}
            placeholder="01012345678"
            className="rounded-md border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-2 text-sm focus:border-[var(--color-accent)] focus:outline-none"
          />
        </label>
        <label className="text-xs">
          <span className="mb-1 block text-[var(--color-text-secondary)]">{isAr ? "الحالة" : "Status"}</span>
          <select
            name="state"
            defaultValue={state ?? ""}
            className="rounded-md border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-2 text-sm"
          >
            <option value="">{isAr ? "الكل" : "All"}</option>
            {COUPON_REQUEST_STATES.map((s) => (
              <option key={s} value={s}>
                {requestStateLabel(s, isAr)}
              </option>
            ))}
          </select>
        </label>
        <button
          type="submit"
          className="rounded-md bg-[var(--color-primary)] px-4 py-2 text-sm font-medium text-white"
        >
          {isAr ? "تطبيق" : "Apply"}
        </button>
        <Link
          href="/admin/coupons"
          className="text-xs text-[var(--color-text-secondary)] underline-offset-4 hover:underline"
        >
          {isAr ? "تصفير" : "Reset"}
        </Link>
      </form>

      {requests === null ? (
        <p className="rounded-lg border border-[var(--color-warning)]/40 bg-[var(--color-warning)]/10 p-4 text-sm text-[var(--color-text)]">
          {isAr
            ? "الطلبات مش ظاهرة: لازم ملفات قاعدة البيانات 0033 و0035 يتشغّلوا الأول في Supabase."
            : "Requests can't be shown: run database migrations 0033 and 0035 in Supabase first."}
        </p>
      ) : (
        <>
          <p className="text-xs text-[var(--color-text-secondary)]">
            {isAr ? `${requests.length} طلب` : `${requests.length} request${requests.length === 1 ? "" : "s"}`}
          </p>
          <div className="overflow-x-auto rounded-lg border border-[var(--color-border)]">
            <table className="w-full min-w-[720px] text-sm">
              <thead className="bg-[var(--color-surface)] text-[var(--color-text-secondary)]">
                <tr>
                  <Th>{isAr ? "الموبايل" : "Mobile"}</Th>
                  <Th>{isAr ? "الحالة" : "Status"}</Th>
                  <Th>{isAr ? "طلبه من" : "Asked from"}</Th>
                  <Th>{isAr ? "الكود" : "Code"}</Th>
                  <Th>{isAr ? "التاريخ" : "Date"}</Th>
                  <Th></Th>
                </tr>
              </thead>
              <tbody>
                {requests.map((r) => (
                  <tr
                    key={r.id}
                    className="border-t border-[var(--color-border)] hover:bg-[var(--color-surface)]/50"
                  >
                    <td className="px-3 py-2 font-mono text-[13px] text-[var(--color-text)]">
                      <Link href={`/admin/coupons/${r.id}`} className="underline-offset-4 hover:underline">
                        <span dir="ltr">{r.mobile}</span>
                      </Link>
                    </td>
                    <td className="whitespace-nowrap px-3 py-2">
                      <RequestStateBadge state={r.state} isAr={isAr}>
                        {r.state === "pending" && (
                          <span className="ms-1.5">
                            · <TimeLeft createdAt={r.requested_at} isAr={isAr} />
                          </span>
                        )}
                      </RequestStateBadge>
                    </td>
                    <td className="max-w-56 truncate px-3 py-2 text-[var(--color-text)]">
                      {r.origin === "admin"
                        ? isAr
                          ? "إنت من لوحة التحكم"
                          : "You, from the dashboard"
                        : r.product
                        ? isAr
                          ? r.product.name_ar
                          : r.product.name_en
                        : isAr
                          ? "الصفحة الرئيسية"
                          : "Homepage"}
                    </td>
                    <td className="px-3 py-2 font-mono text-[12px]">
                      <span dir="ltr">
                        {r.state === "pending" || !r.coupon ? "—" : `${r.coupon.code} · ${r.coupon.percent_off}%`}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-3 py-2 text-[11px] text-[var(--color-text-secondary)]">
                      {new Date(r.requested_at).toLocaleString(isAr ? "ar-EG" : "en-US", {
                        dateStyle: "short",
                        timeStyle: "short",
                        timeZone: "Africa/Cairo",
                      })}
                    </td>
                    <td className="px-3 py-2 text-end">
                      <Link
                        href={`/admin/coupons/${r.id}`}
                        className="text-xs text-[var(--color-primary)] underline-offset-4 hover:underline"
                      >
                        {isAr ? "فتح" : "Open"}
                      </Link>
                    </td>
                  </tr>
                ))}
                {requests.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-3 py-10 text-center text-xs text-[var(--color-text-secondary)]">
                      {q || state
                        ? isAr
                          ? "مفيش طلبات مطابقة للبحث ده."
                          : "No requests match this search."
                        : isAr
                          ? "لسه محدش طلب الخصم. أول طلب هيظهر هنا، وهيجيلك بيه إيميل."
                          : "Nobody has asked yet. The first request will show here, and you'll get an email."}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}

function Th({ children }: { children?: React.ReactNode }) {
  return <th className="px-3 py-2 text-start text-[11px] font-semibold">{children}</th>;
}
