// Admin tools the owner asked for on 2026-12-18 (migration 0035): a coupon
// made from the dashboard, a manual discount on an online order, and
// reopening a cancelled order. Needs 0035 applied.
import {
  DESKTOP, clickByText, createQaProduct, db, deleteOrder, deleteQaProduct, env,
  newPage, placeOrderUI, qaPhone, reporter, sessionCookies, sleep, variantStock,
} from "./lib.mjs";

const SLUG = "zz-qa-admin-tools";

/** Same rule as lib/shipping/shared.ts codFeeFor, written out independently. */
const collectionFee = (n) => (n > 0 ? 30 + 5 * Math.max(0, Math.ceil((n - 1000) / 1000)) : 0);
const codFee = (base) => Math.max(collectionFee(base), collectionFee(base + collectionFee(base)));

async function adminPage(browser, base) {
  const { ctx, page } = await newPage(browser, DESKTOP);
  const host = new URL(base).hostname;
  await page.setCookie(
    ...(await sessionCookies(env.ADMIN_EMAIL, base)),
    { name: "admin_locale", value: "ar", domain: host, path: "/" },
  );
  const dialogs = [];
  page.on("dialog", async (d) => { dialogs.push(d.message()); await d.accept(); });
  return { ctx, page, dialogs };
}

/** Picks a status in the order page's dropdown, like a click would. */
const pickStatus = (page, status) =>
  page.evaluate((s) => {
    const sel = document.querySelector("select");
    if (!sel) return false;
    Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value").set.call(sel, s);
    sel.dispatchEvent(new Event("change", { bubbles: true }));
    return true;
  }, status);

/** Empties a prefilled field, then types (a triple click doesn't select a number input's text). */
async function fill(page, name, value) {
  await page.$eval(`input[name="${name}"]`, (el) => { el.value = ""; });
  await page.type(`input[name="${name}"]`, String(value));
}

const COUPON_PAGE = /\/admin\/coupons\/[0-9a-f-]{36}/;

async function makeCoupon(page, base, { phone, percent, days }) {
  await page.goto(`${base}/admin/coupons/new`, { waitUntil: "networkidle2", timeout: 120000 });
  await fill(page, "phone", phone);
  await fill(page, "percent", percent);
  await fill(page, "days", days);
  await clickByText(page, 'form button[type="submit"]', "طلّع الكود");
  for (let i = 0; i < 30 && !COUPON_PAGE.test(page.url()); i++) {
    await sleep(1000);
    const err = await page.evaluate(() => document.querySelector('[role="alert"]')?.textContent ?? "");
    if (err) return { error: err };
  }
  if (!COUPON_PAGE.test(page.url())) {
    const invalid = await page.$$eval("form input:invalid", (is) => is.map((i) => `${i.name}=${i.value}`));
    return { error: `still on ${page.url()} ${JSON.stringify(invalid)}` };
  }
  await page.waitForNetworkIdle({ timeout: 30000 }).catch(() => {});
  return { url: page.url() };
}

export async function run(browser, base) {
  const r = reporter("admin-tools");
  const orders = [];
  const couponKeys = [];
  try {
    const qa = await createQaProduct({ slug: SLUG, stock: 5, price: 1100 });

    // ── 1. A coupon made from the dashboard ────────────────────────────
    {
      const phone = qaPhone();
      const key = phone.slice(1);
      couponKeys.push(key);
      const { ctx, page } = await adminPage(browser, base);
      const made = await makeCoupon(page, base, { phone, percent: 15, days: 7 });
      r.check("dashboard: new coupon opens its page", !!made.url, made.error ?? page.url());
      const { data: req } = await db
        .from("coupon_requests")
        .select("origin, status, coupon:coupons(code, percent_off, expires_at, phone, source, used_at)")
        .eq("phone", key)
        .maybeSingle();
      r.check("dashboard coupon is filed as an approved request from the admin", req?.origin === "admin" && req?.status === "approved", JSON.stringify(req));
      const days = req?.coupon?.expires_at ? (Date.parse(req.coupon.expires_at) - Date.now()) / 864e5 : 0;
      r.check("it has the owner's percentage and validity", req?.coupon?.percent_off === 15 && days > 6.9 && days < 7.1, `${req?.coupon?.percent_off}% ${days.toFixed(2)} days`);
      r.check("it is the usual first-order code, tied to the number", req?.coupon?.source === "first_order" && req?.coupon?.phone === key);

      const links = await page.$$eval('a[href^="https://wa.me/"]', (as) => as.map((a) => a.href));
      const texts = links.map((h) => new URL(h).searchParams.get("text") ?? "");
      const code = req?.coupon?.code ?? "?";
      r.check("page has the full message on the customer's number", links.some((h, i) => h.includes(`/20${key}`) && texts[i].includes("خاص بيك") && texts[i].includes(code)), texts[0]?.slice(0, 80));
      r.check("page has a button with the code on its own", texts.includes(code), JSON.stringify(texts.map((t) => t.slice(0, 20))));

      await page.goto(`${base}/admin/coupons?q=${phone}`, { waitUntil: "networkidle2", timeout: 120000 });
      const row = await page.evaluate(() => document.querySelector("tbody tr")?.innerText ?? "");
      r.check("the list marks it as made from the dashboard, with its %", row.includes("لوحة التحكم") && row.includes("15%"), row.slice(0, 120));

      const again = await makeCoupon(page, base, { phone, percent: 20, days: 7 });
      const { data: c2 } = await db.from("coupons").select("code, percent_off").eq("phone", key).single();
      r.check("making one again for the same number updates the same code", !!again.url && c2.code === code && c2.percent_off === 20, JSON.stringify(c2));
      await ctx.close();
    }

    // ── 2. Manual discount on an online order ─────────────────────────
    const phone = qaPhone();
    const placed = await placeOrderUI(browser, base, { slug: SLUG, name: "Discount Qzv", phone });
    const orderId = placed.orderId;
    if (orderId) orders.push(orderId);
    await placed.ctx.close();
    r.check("QA COD order placed", !!orderId);
    if (!orderId) throw new Error("no order to test with");
    const before = (await db.from("orders").select("subtotal, shipping_fee, cod_fee, total, view_token").eq("id", orderId).single()).data;
    {
      const { ctx, page } = await adminPage(browser, base);
      await page.goto(`${base}/admin/orders/${orderId}`, { waitUntil: "networkidle2", timeout: 120000 });
      await page.type('input[aria-label="النسبة"]', "10");
      await sleep(300);
      const preview = await page.evaluate(() => document.body.innerText.includes("الإجمالي الجديد"));
      r.check("discount box previews the new total", preview);
      await page.type('input[placeholder^="السبب"]', "QA: كتب الكود غلط");
      await clickByText(page, "button", "طبّق الخصم");
      await sleep(5000);
      const after = (await db.from("orders").select("manual_discount, manual_discount_note, manual_discount_at, cod_fee, total").eq("id", orderId).single()).data;
      const off = Math.round(before.subtotal * 0.1);
      const base10 = before.subtotal - off + Number(before.shipping_fee ?? 0);
      // Orders since 2026-12-28 carry no COD fee, so none is added back.
      const hadFee = Number(before.cod_fee) > 0;
      const want = hadFee ? base10 + codFee(base10) : base10;
      r.check("manual 10% saved with its reason", Number(after.manual_discount) === off && after.manual_discount_note === "QA: كتب الكود غلط" && !!after.manual_discount_at, JSON.stringify(after));
      r.check("total and COD fee recalculated", Number(after.total) === want && Number(after.cod_fee) === (hadFee ? codFee(base10) : 0), `total ${after.total} want ${want}`);

      await page.reload({ waitUntil: "networkidle2" });
      const pageText = await page.evaluate(() => document.body.innerText);
      r.check("order page shows the extra discount line and reason", pageText.includes("خصم إضافي") && pageText.includes("QA: كتب الكود غلط"));

      const { ctx: c2, page: p2 } = await newPage(browser);
      await p2.goto(`${base}/ar/o/${before.view_token}`, { waitUntil: "networkidle2", timeout: 120000 });
      const linkText = await p2.evaluate(() => document.body.innerText);
      r.check("customer's order link shows the extra discount, not the reason", linkText.includes("خصم إضافي") && !linkText.includes("QA: كتب"));
      await c2.close();

      await clickByText(page, "button", "شيل الخصم");
      await sleep(5000);
      const removed = (await db.from("orders").select("manual_discount, manual_discount_note, cod_fee, total").eq("id", orderId).single()).data;
      r.check("removing it brings the original total back", Number(removed.manual_discount) === 0 && !removed.manual_discount_note && Number(removed.total) === Number(before.total) && Number(removed.cod_fee) === Number(before.cod_fee), JSON.stringify(removed));

      const refused = await makeCoupon(page, base, { phone, percent: 10, days: 14 });
      r.check("a number that already ordered can't get a dashboard coupon", (refused.error ?? "").includes("طلب من الموقع قبل كده"), refused.error ?? refused.url);
      await ctx.close();
    }

    // ── 3. Cancel, then reopen ─────────────────────────────────────────
    {
      const { ctx, page, dialogs } = await adminPage(browser, base);
      const open = () => page.goto(`${base}/admin/orders/${orderId}`, { waitUntil: "networkidle2", timeout: 120000 });
      const status = async () => (await db.from("orders").select("status").eq("id", orderId).single()).data.status;

      await open();
      await pickStatus(page, "cancelled");
      await sleep(5000);
      r.check("cancel puts the piece back", (await status()) === "cancelled" && (await variantStock(qa.variantId)) === 5);
      r.check("cancel confirmation says it can be reopened", dialogs.at(-1)?.includes("ترجّعه"), dialogs.at(-1));

      await open();
      const formShown = await page.evaluate(() => document.body.innerText.includes("طبّق الخصم"));
      r.check("no discount box on a cancelled order", !formShown);
      await pickStatus(page, "confirmed");
      await sleep(5000);
      r.check("reopen asks first", dialogs.at(-1)?.includes("ترجّع الطلب الملغي"), dialogs.at(-1));
      r.check("reopened order is confirmed and takes the piece again", (await status()) === "confirmed" && (await variantStock(qa.variantId)) === 4);
      const { data: moves } = await db.from("stock_movements").select("qty_change").eq("reference_id", orderId).eq("reference_type", "order_reopen");
      r.check("reopen is in the stock ledger", moves?.length === 1 && moves[0].qty_change === -1, JSON.stringify(moves));

      await open();
      await pickStatus(page, "cancelled");
      await sleep(5000);
      await db.from("product_variants").update({ stock_qty: 0 }).eq("id", qa.variantId);
      await open();
      const n = dialogs.length;
      await pickStatus(page, "processing");
      await sleep(5000);
      const msg = dialogs.slice(n).find((d) => d.includes("مينفعش")) ?? "";
      r.check("reopen is refused when the piece sold out meanwhile", msg.includes("فاضل منه 0") && (await status()) === "cancelled" && (await variantStock(qa.variantId)) === 0, msg || JSON.stringify(dialogs.slice(n)));
      await db.from("product_variants").update({ stock_qty: 5 }).eq("id", qa.variantId);
      await ctx.close();
    }
  } catch (e) {
    r.check("admin-tools suite crashed", false, String(e?.stack || e).slice(0, 300));
  } finally {
    for (const id of orders) await deleteOrder(id, { restock: false }).catch(() => {});
    for (const key of couponKeys) {
      await db.from("coupon_requests").delete().eq("phone", key);
      await db.from("coupons").delete().eq("phone", key);
    }
    await deleteQaProduct(SLUG);
  }
  return r.lines;
}
