// Subscriber coupons: pending subscriber → admin approves → personal code →
// shopper redeems it at checkout (server-priced) → the code can't be reused.
// First-order discount: shopper leaves a mobile number → request waits in
// /admin/coupons → admin approves → checkout offers the code to that number,
// for its first order only.
// Needs migrations 0029 and 0033. Creates and deletes its own data.
import {
  DESKTOP, clickByText, createQaProduct, db, deleteOrder, deleteQaProduct, env,
  newPage, pickShippingArea, placeOrderUI, qaPhone, reporter, sessionCookies, sleep,
} from "./lib.mjs";

const SLUG = "zz-qa-coupon";
const CODE_RE = /MM-[A-HJ-NP-Z2-9]{6}/;
const MEMORY_KEY = "mm-coupon-request:v1";

const bodyText = (page) => page.evaluate(() => document.body.innerText);
const requestOf = async (phone) =>
  (await db.from("coupon_requests").select("*, coupon:coupons(*)").eq("phone", phone.slice(-10))).data ?? [];

/** Asks for the discount: from the product page's card, or the homepage section. */
async function askUI(browser, base, phone, { from = "product" } = {}) {
  const { ctx, page } = await newPage(browser);
  const path = from === "home" ? "/ar" : `/ar/products/${SLUG}`;
  await page.goto(`${base}${path}`, { waitUntil: "networkidle2", timeout: 120000 });
  await sleep(1500);
  // The homepage form is always open; the card opens on tap.
  const opened = from === "home" || (await clickByText(page, "button", "اطلب الخصم"));
  await sleep(500);
  if (!opened || !(await page.$('input[name="first-order-phone"]'))) {
    return { ctx, page, opened: false, focused: false, text: "" };
  }
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("name") === "first-order-phone");
  await page.type('input[name="first-order-phone"]', phone);
  await page.keyboard.press("Enter");
  // Until the answer or a refusal shows up.
  for (let i = 0; i < 20; i++) {
    await sleep(500);
    const done = await page.evaluate(
      () => !document.querySelector('input[name="first-order-phone"]') || !!document.querySelector('form [role="alert"]'),
    );
    if (done) break;
  }
  return { ctx, page, opened, focused, text: await bodyText(page) };
}

/** Puts the product in the cart and fills checkout up to the Review step. */
async function toReview(page, base, phone) {
  await page.goto(`${base}/ar/products/${SLUG}`, { waitUntil: "networkidle2", timeout: 120000 });
  await sleep(1500);
  await clickByText(page, "button", "أضف للكارت");
  await sleep(2000);
  await page.goto(`${base}/ar/checkout`, { waitUntil: "networkidle2", timeout: 120000 });
  await sleep(2500);
  await page.type("#shipping-name", "Coupon Qzv");
  await page.type("#shipping-phone", phone);
  await page.select("#shipping-governorate", "cairo");
  await pickShippingArea(page);
  const shippingText = await bodyText(page);
  await page.type("#shipping-city", "QA City");
  await page.type("#shipping-street", "QA Street 1");
  await clickByText(page, "form button", "التالي"); await sleep(2500);
  await clickByText(page, "form button", "التالي"); await sleep(1500);
  return { shippingText, reviewText: await bodyText(page) };
}

async function adminPage(browser, base) {
  const { ctx, page } = await newPage(browser, DESKTOP);
  const host = new URL(base).hostname;
  await page.setCookie(
    ...(await sessionCookies(env.ADMIN_EMAIL, base)),
    { name: "admin_locale", value: "ar", domain: host, path: "/" },
  );
  return { ctx, page };
}

export async function run(browser, base) {
  const r = reporter("coupons");
  const orders = [];
  const phones = []; // numbers that asked for the first-order discount
  let subId = null;
  const email = `zz-qa-coupon-${Date.now()}@example.com`;
  try {
    const { productId } = await createQaProduct({ slug: SLUG, stock: 20, price: 1000 });
    const { data: sub, error: subErr } = await db
      .from("newsletter_subscribers")
      .insert({ email, locale: "ar" })
      .select("id, status")
      .single();
    if (subErr) throw subErr;
    subId = sub.id;
    r.check("a new subscriber starts as pending", sub.status === "pending", sub.status);

    // ── Admin approves from the dashboard ────────────────────────────────
    {
      const { ctx, page } = await adminPage(browser, base);
      await page.goto(`${base}/admin/newsletter?review=pending&q=${encodeURIComponent(email)}`, { waitUntil: "networkidle2", timeout: 120000 });
      await sleep(1500);
      await clickByText(page, "button", "موافقة وإصدار كود");
      await sleep(5000);
      const { data: coupons } = await db.from("coupons").select("code, percent_off, expires_at, used_at").eq("subscriber_id", subId);
      const c = coupons?.[0];
      const days = c ? (Date.parse(c.expires_at) - Date.now()) / 86_400_000 : 0;
      r.check("approving issues one personal 10% code", coupons?.length === 1 && c.percent_off === 10 && /^MM-[A-HJ-NP-Z2-9]{6}$/.test(c.code), c?.code);
      r.check("the code expires in ~60 days", days > 59 && days <= 60, days.toFixed(2));
      const { data: s2 } = await db.from("newsletter_subscribers").select("status").eq("id", subId).single();
      r.check("subscriber is now approved", s2.status === "approved");
      await page.goto(`${base}/admin/newsletter?q=${encodeURIComponent(email)}`, { waitUntil: "networkidle2", timeout: 120000 });
      const gmail = await page.evaluate(() => [...document.querySelectorAll('a[href^="https://mail.google.com/"]')].map((a) => a.href));
      const g = gmail[0] ? new URL(gmail[0]) : null;
      r.check("dashboard shows a Gmail message with the code for the subscriber", !!g && g.searchParams.get("to") === email && (g.searchParams.get("body") || "").includes(c.code));
      await ctx.close();
    }
    const { data: [coupon] } = await db.from("coupons").select("code").eq("subscriber_id", subId);

    // ── Wrong code is refused in the preview ─────────────────────────────
    {
      const bad = await placeOrderUI(browser, base, { slug: SLUG, name: "Coupon Qzv", phone: qaPhone(), coupon: "MM-ZZZZZZ" });
      r.check("an unknown code is refused", bad.couponText.includes("الكود ده مش صحيح"));
      if (bad.orderId) {
        orders.push(bad.orderId);
        const { data: o } = await db.from("orders").select("discount_amount").eq("id", bad.orderId).single();
        r.check("…and the order is placed at full price", Number(o.discount_amount) === 0);
      }
      await bad.ctx.close();
    }

    // ── Real redemption ──────────────────────────────────────────────────
    {
      const p = await placeOrderUI(browser, base, { slug: SLUG, name: "Coupon Qzv", phone: qaPhone(), coupon: coupon.code });
      r.check("checkout shows the code discount before ordering", p.couponText.includes("خصم الكود"), p.couponText.slice(0, 0));
      r.check("order with the code goes through", !!p.orderId, p.page.url());
      if (p.orderId) {
        orders.push(p.orderId);
        const { data: o } = await db.from("orders").select("subtotal, discount_amount, shipping_fee, cod_fee, total, coupon_code").eq("id", p.orderId).single();
        // 1000 products − 100 (10%). Since 2026-12-28 shipping is agreed on the
        // call (NULL until the owner sets it) and there is no COD fee.
        r.check(
          "server priced it: 10% off products only",
          Number(o.subtotal) === 1000 && Number(o.discount_amount) === 100 &&
            o.shipping_fee === null && Number(o.cod_fee) === 0 &&
            Number(o.total) === 900 &&
            o.coupon_code === coupon.code,
          JSON.stringify(o),
        );
        const { data: cu } = await db.from("coupons").select("used_at, order_id").eq("code", coupon.code).single();
        r.check("the code is marked used on that order", !!cu.used_at && cu.order_id === p.orderId);
        const txt = await p.page.evaluate(() => document.body.innerText);
        r.check("confirmation page shows the discount", txt.includes("خصم الكود"));
      }
      await p.ctx.close();
    }

    // ── Same code again ─────────────────────────────────────────────────
    {
      const again = await placeOrderUI(browser, base, { slug: SLUG, name: "Coupon Qzv", phone: qaPhone(), coupon: coupon.code });
      r.check("a used code is refused", again.couponText.includes("اتستخدم قبل كده"));
      if (again.orderId) {
        orders.push(again.orderId);
        const { data: o } = await db.from("orders").select("discount_amount").eq("id", again.orderId).single();
        r.check("…and gives no discount", Number(o.discount_amount) === 0);
      }
      await again.ctx.close();
    }

    // ── Redemption is atomic: of two claims, exactly one wins ────────────
    {
      const code = `MM-QA${String(Date.now()).slice(-4).replace(/[01]/g, "7")}`;
      await db.from("coupons").insert({ code, percent_off: 10, email });
      const claim = () =>
        db.from("coupons").update({ used_at: new Date().toISOString() }).eq("code", code).is("used_at", null).select("id");
      const [a, b] = await Promise.all([claim(), claim()]);
      r.check("two simultaneous redemptions: exactly one wins", (a.data?.length ?? 0) + (b.data?.length ?? 0) === 1);
      await db.from("coupons").delete().eq("code", code);
    }

    // ── First-order discount: ask, approve, use, and only once ───────────
    const { error: no0033 } = await db.from("coupon_requests").select("id").limit(1);
    r.check("migration 0033 is applied (coupon requests)", !no0033, no0033?.message);
    if (!no0033) await firstOrderScenario(browser, base, r, { orders, phones, productId });
  } catch (e) {
    r.check("coupons suite crashed", false, e?.stack?.split("\n").slice(0, 3).join("\n") ?? String(e));
  } finally {
    for (const id of orders) await deleteOrder(id).catch(() => {});
    for (const p of phones) {
      await db.from("coupon_requests").delete().eq("phone", p.slice(-10));
      await db.from("coupons").delete().eq("phone", p.slice(-10));
    }
    if (subId) {
      await db.from("coupons").delete().eq("subscriber_id", subId);
      await db.from("newsletter_subscribers").delete().eq("id", subId);
    }
    await db.from("newsletter_subscribers").delete().like("email", "zz-qa-coupon-%");
    await deleteQaProduct(SLUG).catch(() => {});
  }
  return r.lines;
}

async function firstOrderScenario(browser, base, r, { orders, phones, productId }) {
  const phone = qaPhone();
  phones.push(phone);

  // ── Ask from the product page ──────────────────────────────────────────
  const first = await askUI(browser, base, phone);
  r.check("product page offers the first-order discount", first.opened);
  if (!first.opened) return void (await first.ctx.close());
  r.check("opening the card puts the cursor in the phone field", first.focused);
  r.check(
    "the shopper is told to expect a reply on WhatsApp within 24 hours",
    first.text.includes("طلبك وصلنا") && first.text.includes("خلال 24 ساعة") && first.text.includes(phone),
  );
  r.check("no code is shown to the shopper", !CODE_RE.test(first.text));
  {
    const rows = await requestOf(phone);
    r.check(
      "one request is waiting, with the product it came from, and no code yet",
      rows.length === 1 && rows[0].status === "pending" && rows[0].product_id === productId && !rows[0].coupon_id,
      JSON.stringify(rows),
    );
    const memory = (await first.page.evaluate((k) => localStorage.getItem(k), MEMORY_KEY)) ?? "";
    r.check("the browser remembers the request, not the phone", memory !== "" && !memory.includes(phone.slice(-10)));
  }
  await first.page.reload({ waitUntil: "networkidle2", timeout: 120000 });
  await sleep(1500);
  r.check("…and still says so on the next visit", (await bodyText(first.page)).includes("طلبك وصلنا"));

  // ── Same number again, from the homepage on another device ─────────────
  {
    const again = await askUI(browser, base, phone, { from: "home" });
    r.check("the homepage has its own section with the form", again.opened);
    r.check("the homepage form doesn't grab the cursor", !again.focused);
    r.check("asking again gives the same answer and adds nothing", again.text.includes("طلبك وصلنا") && (await requestOf(phone)).length === 1);
    await again.ctx.close();
  }

  // ── Before approval, checkout says nothing about it ────────────────────
  {
    const { shippingText, reviewText } = await toReview(first.page, base, phone);
    r.check("Cairo is promised same-day delivery", shippingText.includes("في نفس اليوم"));
    r.check(
      "checkout shows no button and no offer before approval",
      !reviewText.includes("استخدم كودك") && !reviewText.includes("اطلب الخصم") && reviewText.includes("معاك كود خصم"),
    );
    await first.ctx.close();
  }

  // ── The owner answers from the dashboard ───────────────────────────────
  const admin = await adminPage(browser, base);
  let code = "";
  {
    const { page } = admin;
    await page.goto(`${base}/admin/coupons?q=${phone}`, { waitUntil: "networkidle2", timeout: 120000 });
    await sleep(1500);
    const list = await bodyText(page);
    r.check("the request is in the coupons tab, waiting", list.includes(phone) && list.includes("مستني ردك") && list.includes("فاضل 23 س"));
    const badge = await page.evaluate(() => document.querySelector('nav a[href="/admin/coupons"]')?.textContent ?? "");
    r.check("the sidebar counts waiting requests", /كوبونات الخصم\s*[1-9]/.test(badge), badge);

    const [{ id }] = await requestOf(phone);
    await page.goto(`${base}/admin/coupons/${id}`, { waitUntil: "networkidle2", timeout: 120000 });
    await sleep(1000);
    const waHref = () => page.evaluate(() => document.querySelector('main a[href^="https://wa.me/"], a[href^="https://wa.me/"]')?.href ?? "");
    r.check("its page opens WhatsApp on the customer's number", (await waHref()).startsWith(`https://wa.me/20${phone.slice(1)}?`));
    await clickByText(page, "button", "وافق وطلّع الكود");
    for (let i = 0; i < 20 && !CODE_RE.test(await bodyText(page)); i++) await sleep(500);
    const [req] = await requestOf(phone);
    const c = req.coupon;
    code = c?.code ?? "";
    const days = c ? (Date.parse(c.expires_at) - Date.now()) / 86_400_000 : 0;
    r.check(
      "approving issues one 10% code tied to the number, for 14 days",
      req.status === "approved" && c?.percent_off === 10 && c?.phone === phone.slice(-10) && c?.source === "first_order" && days > 13.9 && days <= 14,
      `${req.status}, ${days.toFixed(2)} days`,
    );
    const msg = new URL((await waHref()) || "https://wa.me/").searchParams.get("text") ?? "";
    r.check("the WhatsApp message carries the code and the product link", !!code && msg.includes(code) && msg.includes(`/products/${SLUG}`));
  }

  // ── Another number can't use it ────────────────────────────────────────
  {
    const other = await placeOrderUI(browser, base, { slug: SLUG, name: "Coupon Qzv", phone: qaPhone(), coupon: code });
    if (other.orderId) orders.push(other.orderId);
    r.check("another phone is refused at checkout", other.couponText.includes("مربوط برقم موبايل تاني"));
    const { data: still } = await db.from("coupons").select("used_at").eq("code", code).single();
    r.check("…and the code is still unused", !still.used_at);
    await other.ctx.close();
  }

  // ── Its own number, on a device that never asked: one tap ──────────────
  {
    const { ctx, page } = await newPage(browser);
    const { reviewText } = await toReview(page, base, phone);
    r.check("checkout offers the approved code", reviewText.includes("استخدم كودك") && reviewText.includes(code));
    await clickByText(page, "form button", "استخدم كودك");
    await sleep(3000);
    r.check("…and the totals show the discount", (await bodyText(page)).includes("خصم الكود"));
    await clickByText(page, 'form button[type="submit"]', "إتمام الطلب");
    for (let i = 0; i < 40 && !page.url().includes("/order-confirmation/"); i++) await sleep(1000);
    const orderId = (page.url().match(/order-confirmation\/([0-9a-f-]{36})/) || [])[1] || null;
    r.check("the first order goes through with the code", !!orderId, page.url());
    if (orderId) {
      orders.push(orderId);
      const { data: o } = await db.from("orders").select("subtotal, discount_amount, coupon_code").eq("id", orderId).single();
      r.check("server took 10% off the products", Number(o.subtotal) === 1000 && Number(o.discount_amount) === 100 && o.coupon_code === code, JSON.stringify(o));
      const { data: cu } = await db.from("coupons").select("used_at, order_id").eq("code", code).single();
      r.check("the code is marked used on that order", !!cu.used_at && cu.order_id === orderId);
      await admin.page.reload({ waitUntil: "networkidle2", timeout: 120000 });
      const detail = await bodyText(admin.page);
      r.check("the request's page shows it was used, and on which order", detail.includes("اشترى بيه") && /MM-\d{4}-/.test(detail));
    }
    await ctx.close();
  }

  // ── After ordering: no second discount ─────────────────────────────────
  {
    const late = await askUI(browser, base, phone);
    r.check("a number that has ordered is refused", late.text.includes("الخصم ده لأول طلب بس"));
    await late.ctx.close();
  }

  // ── Rejected requests ──────────────────────────────────────────────────
  {
    const p2 = qaPhone();
    phones.push(p2);
    const { data: req } = await db.from("coupon_requests").insert({ phone: p2.slice(-10) }).select("id").single();
    await admin.page.goto(`${base}/admin/coupons/${req.id}`, { waitUntil: "networkidle2", timeout: 120000 });
    await sleep(1000);
    await clickByText(admin.page, "button", "ارفض");
    await sleep(4000);
    const [row] = await requestOf(p2);
    r.check("the owner can reject a request, and no code is made", row.status === "rejected" && !row.coupon_id);
    const asked = await askUI(browser, base, p2);
    r.check("a rejected number is told so", asked.text.includes("مش هنقدر نطلّع الخصم للرقم ده"));
    await asked.ctx.close();
  }

  // ── A code approved before an order placed without it ──────────────────
  // (first order only: the rule has to hold at checkout, not just when asking)
  {
    const p3 = qaPhone();
    phones.push(p3);
    const code3 = `MM-QB${String(Date.now()).slice(-4).replace(/[01]/g, "7")}`;
    await db.from("coupons").insert({
      code: code3, percent_off: 10, phone: p3.slice(-10), source: "first_order",
      expires_at: new Date(Date.now() + 86_400_000).toISOString(),
    });
    const plain = await placeOrderUI(browser, base, { slug: SLUG, name: "Coupon Qzv", phone: p3 });
    if (plain.orderId) orders.push(plain.orderId);
    await plain.ctx.close();
    const second = await placeOrderUI(browser, base, { slug: SLUG, name: "Coupon Qzv", phone: p3, coupon: code3 });
    if (second.orderId) orders.push(second.orderId);
    r.check(
      "the code is refused, and not offered, on that number's second order",
      !!plain.orderId && second.couponText.includes("الكود ده لأول طلب بس") && !second.couponText.includes("استخدم كودك"),
    );
    await second.ctx.close();
  }
  await admin.ctx.close();
}
