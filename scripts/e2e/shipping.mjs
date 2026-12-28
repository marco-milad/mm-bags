// Shipping since 2026-12-28 (owner): the area is part of the address but
// its price is no longer shown or charged at checkout. The order arrives
// with shipping_fee NULL and no COD fee; the owner agrees the price on the
// confirmation call and sets it in admin, which moves the total. Same day
// in Cairo and Giza, 1–2 days elsewhere. Also the "handed to courier"
// button and the expected date, and the public policy page.
import {
  DESKTOP, clickByText, createQaProduct, db, deleteOrder, deleteQaProduct, env,
  newPage, overflowPx, placeOrderUI, qaPhone, reporter, sessionCookies, sleep,
} from "./lib.mjs";
import path from "node:path";

const SLUG = "zz-qa-shipping";
const SHOTS = process.env.E2E_SHOTS_DIR || "";

const shot = async (page, name) => {
  if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `${name}.png`), fullPage: true });
};
// Arabic pages print prices in Arabic-Indic digits (١٦٥); compare in Western.
const hasNumber = (t, n) => new RegExp(`(^|[^0-9,])${n}([^0-9,]|$)`).test(t);
const text = (page) =>
  page.evaluate(() =>
    document.body.innerText
      .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
      .replace(/٬/g, ","),
  );

export async function run(browser, base) {
  const r = reporter("shipping");
  const orders = [];
  try {
    await createQaProduct({ slug: SLUG, stock: 10, price: 1000 });
    const { data: zones } = await db.from("shipping_zones").select("id, code, fee, name_ar").eq("is_active", true);
    const zone = (code) => zones.find((z) => z.code === code);
    r.check("areas are seeded", zones.length >= 30, `${zones.length} areas`);

    // ── Checkout: the picker and the prices ─────────────────────────────
    {
      const { ctx, page } = await newPage(browser);
      await page.goto(`${base}/ar/products/${SLUG}`, { waitUntil: "networkidle2", timeout: 120000 });
      await sleep(1500);
      await clickByText(page, "button", "أضف للكارت");
      await sleep(2000);
      await page.goto(`${base}/ar/checkout`, { waitUntil: "networkidle2", timeout: 120000 });
      await sleep(2500);
      const before = await text(page);
      r.check("shipping says it's agreed on the call", before.includes("بنحدده معاك عند التأكيد"));
      r.check("total is labelled without shipping, with the note", before.includes("الإجمالي (من غير الشحن)") && before.includes("الشحن مش محسوب في الإجمالي"));

      await page.select("#shipping-governorate", "sohag");
      await sleep(500);
      r.check("a one-area governorate (Sohag) needs no area picker", !(await page.$("#shipping-zone")));
      const sohag = await text(page);
      r.check("Sohag shows no price and the 1–2 day promise", !hasNumber(sohag, zone("sohag").fee) && sohag.includes("يوم أو اتنين"));

      await page.select("#shipping-governorate", "cairo");
      await sleep(500);
      const options = await page.$$eval("#shipping-zone option", (o) => o.filter((x) => x.value).length);
      r.check("Cairo asks for the area (2 choices)", options === 2, `${options} options`);
      await page.select("#shipping-zone", zone("cairo-east").id);
      await sleep(500);
      const east = await text(page);
      const optionText = await page.$$eval("#shipping-zone option", (o) => o.map((x) => x.textContent ?? "").join(" | "));
      r.check("area choices carry no prices", !/[0-9٠-٩]/.test(optionText), optionText);
      r.check("Cairo shows no price and the same-day promise", !hasNumber(east, zone("cairo-east").fee) && east.includes("في نفس اليوم"));
      await shot(page, "checkout-area-ar-390");
      r.check("no horizontal overflow at 390px", (await overflowPx(page)) <= 0);

      await page.type("#shipping-name", "Ship Qzv");
      await page.type("#shipping-phone", qaPhone());
      await page.type("#shipping-city", "QA City");
      await page.type("#shipping-street", "QA Street 1");
      await clickByText(page, "form button", "التالي");
      await sleep(1500);
      const pay = await text(page);
      r.check("COD says there's no collection fee", pay.includes("من غير أي رسوم تحصيل") && !pay.includes("رسوم تحصيل لشركة الشحن"));
      r.check("InstaPay no longer advertises a saving", !pay.includes("وفّر"));
      await shot(page, "checkout-payment-ar-390");
      await ctx.close();
    }

    // ── A real order is priced on the server ────────────────────────────
    const placed = await placeOrderUI(browser, base, { slug: SLUG, name: "Ship Qzv", phone: qaPhone() });
    const orderId = placed.orderId;
    if (orderId) orders.push(orderId);
    r.check("COD order placed with an area", !!orderId, placed.page.url());
    if (orderId) {
      await sleep(2000);
      const conf = await text(placed.page);
      r.check(
        "confirmation page: shipping to be agreed, total without it",
        conf.includes("ونتفق على سعر الشحن") && conf.includes("بنحدده معاك عند التأكيد") && conf.includes("الإجمالي (من غير الشحن)"),
      );
      await shot(placed.page, "order-confirmation-ar-390");
    }
    await placed.ctx.close();
    if (!orderId) return r.lines;

    const { data: o } = await db.from("orders")
      .select("shipping_fee, cod_fee, total, shipping_zone_id, shipping_address, view_token").eq("id", orderId).single();
    const cairo = zone("cairo");
    r.check(
      "server charged the products only: shipping NULL, no COD fee",
      o.shipping_fee === null && Number(o.cod_fee) === 0 && Number(o.total) === 1000 && o.shipping_zone_id === cairo.id,
      JSON.stringify({ fee: o.shipping_fee, cod: o.cod_fee, total: o.total }),
    );
    r.check("the order remembers the area name", o.shipping_address?.shipping_zone === cairo.name_ar);

    // ── Admin: price table, then hand the order to the courier ──────────
    {
      const { ctx, page } = await newPage(browser, DESKTOP);
      const host = new URL(base).hostname;
      await page.setCookie(...(await sessionCookies(env.ADMIN_EMAIL, base)), { name: "admin_locale", value: "ar", domain: host, path: "/" });
      await page.goto(`${base}/admin/shipping`, { waitUntil: "networkidle2", timeout: 120000 });
      const table = await text(page);
      r.check("admin price table is marked as the owner's own reference", table.includes("أسعار الشحن") && table.includes("مرجع ليك إنت بس"));
      await shot(page, "admin-shipping");

      await db.from("orders").update({ status: "confirmed" }).eq("id", orderId);
      await page.goto(`${base}/admin/orders/${orderId}`, { waitUntil: "networkidle2", timeout: 120000 });
      const detail = await text(page);
      r.check(
        "admin order shows the area, shipping not set and the total without it",
        detail.includes(cairo.name_ar) && detail.includes("لسه متحددش") && detail.includes("الإجمالي (من غير الشحن)"),
      );
      // The owner enters the price agreed on the call.
      await page.type('input[aria-label="سعر الشحن بالجنيه"]', "120");
      await sleep(500);
      const preview = await text(page);
      r.check("shipping form previews the new total", preview.includes("الإجمالي الجديد") && preview.includes("1,120"));
      await clickByText(page, "button", "احفظ سعر الشحن");
      await sleep(4000);
      const { data: priced } = await db.from("orders").select("shipping_fee, cod_fee, total").eq("id", orderId).single();
      r.check(
        "saving it adds the shipping to the total",
        Number(priced.shipping_fee) === 120 && Number(priced.total) === 1120 && Number(priced.cod_fee) === 0,
        JSON.stringify(priced),
      );
      await shot(page, "admin-order-shipping-set");
      await page.reload({ waitUntil: "networkidle2", timeout: 120000 });
      const detail2 = await text(page);
      r.check("admin order now shows the agreed shipping", detail2.includes("عليه دلوقتي") && !detail2.includes("الإجمالي (من غير الشحن)"));
      await clickByText(page, "button", "اتسلّم للمندوب");
      await sleep(5000);
      await shot(page, "admin-order-handed");
      const { data: after } = await db.from("orders").select("status, shipped_at").eq("id", orderId).single();
      const { data: cod } = await db.from("cod_tracking").select("courier_name, estimated_delivery").eq("order_id", orderId).maybeSingle();
      const expected = new Date(new Date(after.shipped_at ?? 0).getTime() + 48 * 3600 * 1000)
        .toLocaleDateString("en-CA", { timeZone: "Africa/Cairo" });
      r.check("handover marks it shipped and stamps the time", after.status === "shipped" && !!after.shipped_at, JSON.stringify(after));
      r.check("expected date = pickup + 2 days, courier Urgent", cod?.estimated_delivery === expected && cod?.courier_name === "Urgent", JSON.stringify(cod));
      await ctx.close();
    }

    // ── The customer's order link shows the date and the agreed shipping ─
    {
      const { ctx, page } = await newPage(browser);
      await page.goto(`${base}/ar/o/${o.view_token}`, { waitUntil: "networkidle2", timeout: 120000 });
      const t = await text(page);
      r.check("order link shows 'arrives by', the agreed shipping and no collection fee", t.includes("يوصلك لحد") && t.includes("120") && t.includes("1,120") && !t.includes("رسوم التحصيل"));
      await shot(page, "order-link-shipped-390");
      await ctx.close();
    }

    // ── Public policy page ──────────────────────────────────────────────
    {
      const { ctx, page } = await newPage(browser);
      await page.goto(`${base}/ar/shipping-policy`, { waitUntil: "networkidle2", timeout: 120000 });
      const t = await text(page);
      r.check("shipping policy shows no price table", t.includes("أسعار الشحن") && !t.includes("مرسى علم"));
      r.check(
        "policy: Cairo distribution centre, same day in Cairo and Giza, 1–2 days elsewhere, no collection fee",
        t.includes("مركز توزيع في القاهرة") && t.includes("القاهرة والجيزة") && !t.includes("والجيزة والقليوبية") &&
          t.includes("في نفس اليوم") && t.includes("يوم أو اتنين") && t.includes("مفيش رسوم تحصيل") && !t.includes("28–36"),
      );
      r.check("policy page has no horizontal overflow at 390px", (await overflowPx(page)) <= 0);
      await ctx.close();
    }
  } catch (e) {
    r.check("suite ran without crashing", false, e.message);
  } finally {
    for (const id of orders) await deleteOrder(id).catch(() => {});
    await deleteQaProduct(SLUG).catch(() => {});
  }
  return r.lines;
}
