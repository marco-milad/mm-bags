import { NextResponse } from "next/server";
import { newsletterSchema } from "@/lib/newsletter-schema";
import { emailFrom, getResend } from "@/lib/email";
import { sendOwnerAlert } from "@/lib/notifications/owner-alert";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";
import { hitLimits, ipFromRequest } from "@/lib/security/rate-limit";
import { verifyHuman } from "@/lib/security/turnstile";
import { TURNSTILE_FIELD } from "@/lib/security/turnstile-core";
import { SITE_URL } from "@/lib/seo/site";

export const runtime = "nodejs";

/**
 * POST /api/newsletter
 *
 * Subscribes an email address, sends a welcome email (no code: the personal
 * 10% code is issued only after Marco approves the subscriber),
 * and notifies the admin. The Supabase write happens BEFORE the email sends
 * so a Resend outage doesn't drop the subscription. If the welcome email
 * fails we still return success — the subscriber is in the list and Marco
 * can follow up manually from the admin notification (which retries on a
 * separate call below and is best-effort).
 *
 * Re-subscribes (same email twice) are handled with an upsert that flips
 * `is_active` back to true and bumps `subscribed_at`, so a user who
 * unsubscribed once and comes back is fully re-activated by the same flow.
 */
export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "invalid_body" }, { status: 400 });
  }

  const parsed = newsletterSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "validation_failed" }, { status: 400 });
  }

  const email = parsed.data.email.toLowerCase().trim();
  const locale = parsed.data.locale;

  // Each signup emails the address given — without a cap this endpoint could
  // be used to bomb someone's inbox and burn the email quota (audit M3).
  const ip = ipFromRequest(request);
  const limited = await hitLimits([
    ["newsletterPerIp", ip],
    ["newsletterPerEmail", email],
  ]);
  if (!limited.ok) {
    return NextResponse.json(
      { error: "rate_limited" },
      { status: 429, headers: { "Retry-After": String(limited.retryAfterSec) } },
    );
  }
  const token = (body as Record<string, unknown> | null)?.[TURNSTILE_FIELD];
  if (!(await verifyHuman(token, ip, "newsletter"))) {
    return NextResponse.json({ error: "human_check_failed" }, { status: 403 });
  }

  // 1) Persist the subscription. Upsert on `email` so a returning subscriber
  // flips back to active without surfacing a unique-violation error.
  try {
    const supabase = getSupabaseAdminClient();
    const { error } = await supabase
      .from("newsletter_subscribers")
      .upsert(
        {
          email,
          locale,
          is_active: true,
          subscribed_at: new Date().toISOString(),
        },
        { onConflict: "email" },
      );
    if (error) {
      console.error("[newsletter] supabase error", error);
      return NextResponse.json({ error: "db_error" }, { status: 500 });
    }
  } catch (err) {
    console.error("[newsletter] db setup", err);
    return NextResponse.json({ error: "db_error" }, { status: 500 });
  }

  // 2) Alert Marco (the subscriber waits for his approval) + welcome email.
  // Both are best-effort: we log any failure but still return success so the
  // subscriber is treated as signed up (which they are — in the table).
  await sendOwnerAlert({
    subject: "[M.M Bags] مشترك جديد في النشرة",
    text: `📩 مشترك جديد مستني موافقتك وكود الخصم: ${email}\n${SITE_URL}/admin/newsletter?review=pending`,
  });
  try {
    const resend = getResend();
    const from = emailFrom();

    const { welcomeSubject, welcomeHtml } = buildWelcomeEmail(locale);

    const { error } = await resend.emails.send({
      from,
      to: email,
      subject: welcomeSubject,
      html: welcomeHtml,
    });
    if (error) console.warn("[newsletter] welcome email failed:", error.message);
  } catch (err) {
    // Resend not configured, network failure, etc. Subscription is already
    // safe in the DB so we still return success.
    console.warn("[newsletter] email send skipped", err);
  }

  return NextResponse.json({ success: true });
}

/**
 * Builds the welcome email in the subscriber's locale. Kept inline because
 * the template is short and we don't have an email-template system yet —
 * if we add more transactional emails, extract to lib/emails/.
 */
function buildWelcomeEmail(locale: "ar" | "en"): {
  welcomeSubject: string;
  welcomeHtml: string;
} {
  if (locale === "ar") {
    return {
      welcomeSubject: "أهلاً بيك في M.M Bags 🧳",
      welcomeHtml: `
        <div dir="rtl" style="font-family:system-ui,-apple-system,'Tajawal','Segoe UI',sans-serif;max-width:560px;margin:0 auto;padding:32px;color:#1a1a1a;text-align:right">
          <h1 style="margin:0 0 12px;font-size:22px;color:#0d2540">أهلاً بيك في M.M Bags 🧳</h1>
          <p style="margin:0 0 20px;font-size:15px;line-height:1.7;color:#444">
            شكراً إنك اشتركت معنا. هنبعتلك أحدث التشكيلات والعروض الحصرية، من غير سبام.
          </p>
          <p style="margin:0 0 20px;font-size:15px;line-height:1.7;color:#444">
            اشتراكك وصلنا، وهنبعتلك قريب كود خصم ١٠٪ خاص بيك على أول طلب.
          </p>
          <p style="margin:0;font-size:14px;color:#666">سافر بذكاء. سافر بأناقة.<br/>— ماركو ميلاد</p>
        </div>
      `,
    };
  }
  return {
    welcomeSubject: "Welcome to M.M Bags 🧳",
    welcomeHtml: `
      <div style="font-family:system-ui,-apple-system,'Segoe UI',sans-serif;max-width:560px;margin:0 auto;padding:32px;color:#1a1a1a">
        <h1 style="margin:0 0 12px;font-size:22px;color:#0d2540">Welcome to M.M Bags 🧳</h1>
        <p style="margin:0 0 20px;font-size:15px;line-height:1.7;color:#444">
          Thanks for subscribing — we'll keep you in the loop on new arrivals and subscriber-only offers. No spam, ever.
        </p>
        <p style="margin:0 0 20px;font-size:15px;line-height:1.7;color:#444">
          We've received your subscription and will send you a personal 10% code for your first order soon.
        </p>
        <p style="margin:0;font-size:14px;color:#666">Travel smart. Travel in style.<br/>— Marco Milad</p>
      </div>
    `,
  };
}
