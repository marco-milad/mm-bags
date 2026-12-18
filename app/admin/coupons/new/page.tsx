import Link from "next/link";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { requireAdmin } from "@/lib/admin/auth";
import { getAdminLocale } from "@/lib/admin/locale";
import { ManualCouponForm } from "@/components/admin/coupons/ManualCouponForm";

export const dynamic = "force-dynamic";

/** /admin/coupons/new — a code for a customer who didn't ask on the site. */
export default async function NewCouponPage() {
  await requireAdmin(["admin", "manager"]);
  const isAr = (await getAdminLocale()) === "ar";
  const BackArrow = isAr ? ArrowRight : ArrowLeft;

  return (
    <div className="space-y-6">
      <Link
        href="/admin/coupons"
        className="inline-flex items-center gap-1.5 text-xs text-[var(--color-text-secondary)] hover:text-[var(--color-text)]"
      >
        <BackArrow className="h-3 w-3" />
        {isAr ? "رجوع لكوبونات الخصم" : "Back to discount coupons"}
      </Link>
      <header>
        <h1 className="font-display text-2xl text-[var(--color-text)]">
          {isAr ? "كوبون خصم جديد" : "New discount code"}
        </h1>
        <p className="mt-1 max-w-xl text-sm text-[var(--color-text-secondary)]">
          {isAr
            ? "اكتب رقم العميل والنسبة. بعد ما الكود يطلع، هتلاقي الرسالة جاهزة وزرار يفتحلك واتساب العميل."
            : "Enter the customer's number and the percentage. Once the code is made, the message is ready with a button that opens the customer's WhatsApp."}
        </p>
      </header>
      <ManualCouponForm isAr={isAr} />
    </div>
  );
}
