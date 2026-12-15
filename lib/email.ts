import "server-only";

import { Resend } from "resend";

/**
 * Single shared Resend client. We instantiate lazily so importing this
 * module doesn't blow up at build time when RESEND_API_KEY isn't set
 * (e.g. preview deploys, type-check runs).
 */
let cached: Resend | null = null;

export function getResend(): Resend {
  if (cached) return cached;
  const key = process.env.RESEND_API_KEY;
  if (!key) {
    // We throw a clear runtime error instead of letting the SDK's own
    // less-helpful message bubble up. Callers should catch + return a 500.
    throw new Error("RESEND_API_KEY is not configured");
  }
  cached = new Resend(key);
  return cached;
}

// The store's own domain (verified in Resend). mmbags.com is NOT ours.
export const EMAIL_FROM_DEFAULT = "M.M Bags <orders@2mbags.com>";

export function emailFrom(): string {
  const from = process.env.EMAIL_FROM?.trim();
  if (!from) return EMAIL_FROM_DEFAULT;
  // If env value is bare email, wrap with brand name. If it's already
  // "Name <addr>", let it through.
  return from.includes("<") ? from : `M.M Bags <${from}>`;
}

/**
 * Where a customer's "Reply" goes (EMAIL_REPLY_TO), or undefined to let
 * replies go to the sender address. Deliberately not ADMIN_EMAIL: that is
 * the admin login, not a mailbox anyone reads.
 */
export function replyToEmail(): string | undefined {
  return process.env.EMAIL_REPLY_TO?.trim() || undefined;
}
