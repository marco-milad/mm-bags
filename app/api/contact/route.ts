import { NextResponse } from "next/server";
import { contactFormSchema, CONTACT_SUBJECT_LABELS } from "@/lib/contact-schema";
import { sendOwnerAlert } from "@/lib/notifications/owner-alert";
import { hitLimit, ipFromRequest } from "@/lib/security/rate-limit";
import { verifyHuman } from "@/lib/security/turnstile";
import { TURNSTILE_FIELD } from "@/lib/security/turnstile-core";

export const runtime = "nodejs";

/**
 * POST /api/contact
 *
 * Validates a contact form payload with Zod, blocks honeypot fills, and
 * alerts Marco (Telegram and/or email, see lib/notifications/owner-alert).
 * The message isn't stored anywhere else, so when no channel accepts it the
 * customer gets an error and the WhatsApp option instead of a false "sent".
 *
 * Errors are returned as `{ error: string }` so the client can surface a
 * localized message; we never echo Zod's raw messages to end users.
 */
export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "invalid_body" }, { status: 400 });
  }

  const parsed = contactFormSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "validation_failed" }, { status: 400 });
  }

  // Honeypot — silently 200 so spammers can't differentiate.
  if (parsed.data.hp) {
    return NextResponse.json({ success: true });
  }

  // Each message alerts Marco: cap per network (audit M3).
  const ip = ipFromRequest(request);
  const limited = await hitLimit("contactPerIp", ip);
  if (!limited.ok) {
    return NextResponse.json(
      { error: "rate_limited" },
      { status: 429, headers: { "Retry-After": String(limited.retryAfterSec) } },
    );
  }
  const token = (body as Record<string, unknown> | null)?.[TURNSTILE_FIELD];
  if (!(await verifyHuman(token, ip, "contact"))) {
    return NextResponse.json({ error: "human_check_failed" }, { status: 403 });
  }

  const { name, email, phone, subject, message, locale } = parsed.data;
  const subjectLabels = CONTACT_SUBJECT_LABELS[subject];
  const subjectDisplay = locale === "ar" ? subjectLabels.ar : subjectLabels.en;

  const sent = await sendOwnerAlert({
    subject: `[M.M Bags] ${subjectDisplay} — ${name}`,
    replyTo: email,
    text: [
      `✉️ رسالة من صفحة التواصل: ${subjectDisplay}`,
      `الاسم: ${name}`,
      `الإيميل: ${email}`,
      ...(phone ? [`الموبايل: ${phone}`] : []),
      "",
      message,
    ].join("\n"),
  });
  if (!sent) return NextResponse.json({ error: "send_failed" }, { status: 502 });

  return NextResponse.json({ success: true });
}
