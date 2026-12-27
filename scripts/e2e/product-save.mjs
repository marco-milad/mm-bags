// «حفظ التعديلات» on the product edit page also saves the variant rows
// (owner, 2026-12-27: prices typed into the rows never reached the site,
// because each row only saved through its own small «حفظ» button).
import {
  DESKTOP, createQaProduct, db, deleteQaProduct, env, newPage, reporter, sessionCookies, sleep,
} from "./lib.mjs";

const SLUG = "zz-qa-product-save";

const variant = async (id) =>
  (await db.from("product_variants").select("*").eq("id", id).single()).data;

/** Replaces a row input's value the way typing would. */
async function setField(page, formId, name, value) {
  const sel = `input[form="${formId}"][name="${name}"]`;
  await page.$eval(sel, (el) => { el.value = ""; });
  await page.type(sel, String(value));
}

async function bigSave(page) {
  await page.evaluate(() => {
    const btn = [...document.querySelectorAll("button[type=submit]")]
      .find((b) => b.textContent.includes("حفظ التعديلات"));
    btn.click();
  });
  // The button disables while the action runs; wait until it is back.
  await sleep(500);
  await page.waitForFunction(() => {
    const btn = [...document.querySelectorAll("button[type=submit]")]
      .find((b) => b.textContent.includes("حفظ التعديلات"));
    return btn && !btn.disabled;
  }, { timeout: 60000 });
  await sleep(800);
}

const bodyText = (page) => page.evaluate(() => document.body.innerText);

export async function run(browser, base) {
  const r = reporter("product-save");
  let ctx;
  try {
    const { productId, variantId: aId } = await createQaProduct({ slug: SLUG, stock: 10, price: 100 });
    // Row B stays untouched. Its uppercase hex would come back lowercased
    // if the bulk save wrongly re-saved it, so it doubles as the canary.
    const { data: b, error } = await db.from("product_variants").insert({
      product_id: productId, color_ar: "أبيض", color_en: "White", color_hex: "#AABBCC",
      sku: "QA-zz-qa-product-save-B", stock_qty: 5, price_override: 200,
    }).select("id").single();
    if (error) throw error;
    const bId = b.id;

    const opened = await newPage(browser, DESKTOP);
    ctx = opened.ctx;
    const page = opened.page;
    const host = new URL(base).hostname;
    await page.setCookie(
      ...(await sessionCookies(env.ADMIN_EMAIL, base)),
      { name: "admin_locale", value: "ar", domain: host, path: "/" },
    );
    page.on("dialog", (d) => d.accept());
    const edit = `${base}/admin/products/${productId}/edit`;
    await page.goto(edit, { waitUntil: "networkidle2", timeout: 120000 });

    // 1. Edit row A, type a new row, press only the big button.
    await setField(page, `v-${aId}`, "price_override", 123);
    await setField(page, `v-${aId}`, "stock_qty", 7);
    const newForm = await page.$eval('input[form^="v-new-"][name="stock_qty"]', (el) => el.getAttribute("form"));
    await setField(page, newForm, "color_ar", "تجربة");
    await setField(page, newForm, "stock_qty", 3);
    await setField(page, newForm, "price_override", 321);
    await bigSave(page);

    const a1 = await variant(aId);
    const b1 = await variant(bId);
    const { data: all1 } = await db.from("product_variants").select("*").eq("product_id", productId);
    const added = all1.find((v) => v.color_ar === "تجربة");
    const text1 = await bodyText(page);
    r.check("big save stores the edited row's price and stock", a1.price_override === 123 && a1.stock_qty === 7, JSON.stringify({ price: a1.price_override, stock: a1.stock_qty }));
    r.check("big save leaves an untouched row alone", b1.price_override === 200 && b1.stock_qty === 5 && b1.color_hex === "#AABBCC", JSON.stringify({ price: b1.price_override, stock: b1.stock_qty, hex: b1.color_hex }));
    r.check("big save adds the typed new row", !!added && added.price_override === 321 && added.stock_qty === 3, JSON.stringify(added ?? null));
    r.check("success banner shows after the big save", text1.includes("تم حفظ التعديلات"), text1.slice(0, 200));

    // 2. After a reload the row shows the saved price (it really persisted).
    await page.goto(edit, { waitUntil: "networkidle2", timeout: 120000 });
    const shown = await page.$eval(`input[form="v-${aId}"][name="price_override"]`, (el) => el.value);
    r.check("reloaded row shows the saved price", shown === "123", shown);

    // 3. A row that fails (duplicate SKU) is reported, the others still save.
    await setField(page, `v-${aId}`, "sku", "QA-zz-qa-product-save-B");
    await setField(page, `v-${bId}`, "price_override", 250);
    await bigSave(page);
    const a2 = await variant(aId);
    const b2 = await variant(bId);
    const text2 = await bodyText(page);
    r.check("a failing row does not stop the other rows", b2.price_override === 250, String(b2.price_override));
    r.check("the failing row is not written", a2.sku !== "QA-zz-qa-product-save-B", a2.sku);
    r.check("the banner says some rows failed", text2.includes("ما اتحفظش"), text2.slice(0, 300));
    r.check("the failing row shows its error", text2.includes("SKU already in use"), "");
  } catch (e) {
    r.check("product-save suite crashed", false, String(e?.stack || e).slice(0, 300));
  } finally {
    await ctx?.close().catch(() => {});
    await deleteQaProduct(SLUG);
  }
  return r.lines;
}
