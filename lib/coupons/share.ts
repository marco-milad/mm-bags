/**
 * Sending people their code without a mail domain or a WhatsApp API: the
 * admin opens a pre-filled Gmail window (newsletter codes) or WhatsApp chat
 * (first-order codes) on Marco's own account and presses Send.
 * Pure — tested in __tests__/share.test.ts.
 */
import { couponDateText } from "./code";

export function couponMessage(opts: {
  locale: "ar" | "en";
  code: string;
  percentOff: number;
  expiresAt: string | null;
  siteUrl: string;
}): { subject: string; body: string } {
  const until = opts.expiresAt ? couponDateText(opts.expiresAt, opts.locale === "ar") : null;
  const shop = `${opts.siteUrl.replace(/\/+$/, "")}/${opts.locale}/catalog`;

  if (opts.locale === "ar") {
    return {
      subject: `كود خصم ${opts.percentOff}٪ خاص بيك من M.M Bags`,
      body: [
        "أهلاً بيك 👋",
        "",
        `شكرًا إنك اشتركت في نشرة M.M Bags. ده كود خصم ${opts.percentOff}٪ خاص بيك على أول طلب:`,
        "",
        opts.code,
        "",
        `اكتبه في خانة «معاك كود خصم؟» في صفحة الدفع. الكود بيتستخدم مرة واحدة${until ? `، وصالح لحد ${until}` : ""}.`,
        "",
        `تسوّق من هنا: ${shop}`,
        "",
        "سافر بذكاء. سافر بأناقة.",
        "— ماركو ميلاد، M.M Bags",
      ].join("\n"),
    };
  }
  return {
    subject: `Your personal ${opts.percentOff}% code from M.M Bags`,
    body: [
      "Hello 👋",
      "",
      `Thanks for subscribing to the M.M Bags newsletter. Here is your personal ${opts.percentOff}% code for your first order:`,
      "",
      opts.code,
      "",
      `Enter it under "Have a discount code?" at checkout. It works once${until ? ` and is valid until ${until}` : ""}.`,
      "",
      `Shop here: ${shop}`,
      "",
      "Travel smart. Travel in style.",
      "— Marco Milad, M.M Bags",
    ].join("\n"),
  };
}

/**
 * WhatsApp text for an approved first-order request, in the language the
 * shopper asked in. `reminder` is the one nudge the form said to expect
 * before the code runs out.
 */
export function firstOrderCodeText(opts: {
  locale: "ar" | "en";
  code: string;
  percentOff: number;
  expiresAt: string | null;
  siteUrl: string;
  /** The product they asked from, so the link takes them back to it. */
  productSlug?: string | null;
  reminder?: boolean;
  /** False for a code the owner made himself: nobody asked on the site. */
  asked?: boolean;
}): string {
  const isAr = opts.locale === "ar";
  const until = opts.expiresAt ? couponDateText(opts.expiresAt, isAr) : null;
  const path = opts.productSlug ? `products/${opts.productSlug}` : "catalog";
  const link = `${opts.siteUrl.replace(/\/+$/, "")}/${opts.locale}/${path}`;
  const asked = opts.asked ?? true;
  if (isAr) {
    return [
      opts.reminder
        ? `أهلاً بيك من M.M Bags 👋 كود خصم ${opts.percentOff}% على أول طلب لسه مستنيك:`
        : asked
          ? `أهلاً بيك من M.M Bags 👋 ده كود خصم ${opts.percentOff}% اللي طلبته على أول طلب:`
          : `أهلاً بيك من M.M Bags 👋 ده كود خصم ${opts.percentOff}% خاص بيك على أول طلب:`,
      "",
      opts.code,
      "",
      `${until ? `صالح لحد ${until}، و` : ""}بيشتغل مرة واحدة وبرقم الموبايل ده بس.`,
      "في صفحة الدفع اكتب نفس الرقم وهتلاقي زرار «استخدم كودك».",
      "",
      `اطلب من هنا: ${link}`,
    ].join("\n");
  }
  return [
    opts.reminder
      ? `Hello from M.M Bags 👋 Your ${opts.percentOff}% code for your first order is still waiting:`
      : asked
        ? `Hello from M.M Bags 👋 Here is the ${opts.percentOff}% code you asked for, for your first order:`
        : `Hello from M.M Bags 👋 Here is a ${opts.percentOff}% code just for you, for your first order:`,
    "",
    opts.code,
    "",
    `It works once, with this mobile number only${until ? `, until ${until}` : ""}.`,
    'At checkout, enter the same number and tap "Use your code".',
    "",
    `Order here: ${link}`,
  ].join("\n");
}

/** Opens the chat before a decision is made, or once there is no code to send. */
export function firstOrderGreetingText(locale: "ar" | "en"): string {
  return locale === "ar"
    ? "أهلاً بيك من M.M Bags 👋 بنكلمك بخصوص خصم أول طلب اللي طلبته من الموقع."
    : "Hello from M.M Bags 👋 We're messaging you about the first-order discount you asked for on our website.";
}

/** Gmail web compose URL (opens in the signed-in Google account). */
export function gmailComposeUrl(to: string, subject: string, body: string): string {
  const p = new URLSearchParams({ view: "cm", fs: "1", to, su: subject, body });
  return `https://mail.google.com/mail/?${p.toString()}`;
}
