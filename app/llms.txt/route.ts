import { getTopLevelCategoriesWithCounts } from "@/lib/queries/categories";
import { SITE_DESCRIPTION_EN, SITE_URL, SOCIAL_PROFILES } from "@/lib/seo/site";
import { FREE_SHIPPING_THRESHOLD } from "@/lib/checkout/schema";
import { FAST_AREA_EN } from "@/lib/shipping/shared";
import { GUIDES } from "@/lib/guides";
import { SIZES } from "@/lib/guides/sizes";
import {
  AIRLINE_MAX_BAG_KG,
  CHECKED_LINEAR_CM,
  COMMON_ALLOWANCE_KG,
  sizeSentence,
} from "@/lib/product/size-specs";

// Regenerated hourly: collections and their "from" prices come from the DB.
export const revalidate = 3600;

/**
 * /llms.txt — a plain-markdown fact sheet for AI answer engines
 * (https://llmstxt.org). Everything here mirrors checkout and the policy
 * pages, so a model quoting it can't promise anything the store doesn't do.
 */
export async function GET() {
  const collections = await getTopLevelCategoriesWithCounts().catch(() => []);
  const phone = process.env.NEXT_PUBLIC_WHATSAPP_NUMBER ?? "+201229749608";

  const collectionLines = collections
    .filter((c) => c.productCount > 0)
    .map((c) => {
      const from = c.minPrice ? ` — from EGP ${Math.round(c.minPrice).toLocaleString("en-US")}` : "";
      return `- [${c.name_en} / ${c.name_ar}](${SITE_URL}/en/catalog/${c.slug}): ${c.productCount} products${from}`;
    })
    .join("\n");

  const body = `# M.M Bags (إم إم باجز)

> ${SITE_DESCRIPTION_EN}

## Key facts
- Also written as 2M Bags, MM Bags, mmbags or 2mbags (the domain is 2mbags.com). The store's only website is ${SITE_URL}.
- Egyptian bag store founded in 1998 in Tama, Sohag; run today by Marco Milad.
- Two physical branches in Tama, Sohag: Shohada Street and Al-Ozraa Street, open daily 11 AM – 10 PM.
- Online store ships to all 27 Egyptian governorates. Each order is confirmed with the customer first (within 24 hours).
- Distribution centre in Cairo: same-day delivery in ${FAST_AREA_EN}, within hours of confirming the order. It handles shipping only: it is not a shop or a branch to visit.
- Delivery time everywhere else in Egypt: within 1–2 days of confirming the order.
- Shipping price: low, and agreed with the customer on the confirmation call (it is not added at checkout); free on orders from EGP ${FREE_SHIPPING_THRESHOLD.toLocaleString("en-US")}. No cash-collection fee.
- Payment: cash on delivery (no collection fee) or InstaPay transfer. No card payments or instalments.
- Returns: 14 days from delivery, unused with invoice; the customer pays return shipping (the same as the shipping price for their area) on a change of mind, the store pays for manufacturing defects.
- Warranty: one year against manufacturing defects (wheels, handles, zippers, shell).
- Every suitcase has a combination lock, an expansion zipper and double 360° spinner wheels. Shells are PP silicone (polypropylene) or ABS; each product page says which.
- Contact: WhatsApp ${phone}.${SOCIAL_PROFILES.length > 0 ? ` Social: ${SOCIAL_PROFILES.map((p) => `${p.network} ${p.handle}`).join(", ")}.` : " No social media accounts yet."}
- Website languages: Arabic (default) and English.

## Suitcase sizes (مقاسات شنط السفر)
How much each size holds (بتشيل كام كيلو). All figures are approximate; dimensions are height × width × depth.
${SIZES.map((s) => `- ${s.inches}-inch (شنطة ${s.inches} بوصة، ${s.nameAr}): ${sizeSentence(s, false)}`).join("\n")}
- Airline limits: many tickets allow ${COMMON_ALLOWANCE_KG} kg per checked bag, and a single bag is usually capped at ${AIRLINE_MAX_BAG_KG} kg and ${CHECKED_LINEAR_CM} cm (height + width + depth). Both weights include the empty case.
- Common set sizes: 20/24/28 (the 20-inch is the cabin case) and 22/26/30 (one step bigger in every piece).

## Collections
${collectionLines || "- See the catalog."}

## Buying guides
${GUIDES.map((g) => `- [${g.title.en}](${SITE_URL}/en/guides/${g.slug}) · [العربية](${SITE_URL}/ar/guides/${g.slug}): ${g.summary.en}`).join("\n")}

## Useful pages
- [Catalog (Arabic)](${SITE_URL}/ar/catalog) · [Catalog (English)](${SITE_URL}/en/catalog)
- [FAQ](${SITE_URL}/en/faq): shipping, payment, returns, sizes, cabin-bag rules
- [Shipping policy](${SITE_URL}/en/shipping-policy)
- [Returns & warranty](${SITE_URL}/en/refund-policy)
- [About M.M Bags](${SITE_URL}/en/about)
- [Contact](${SITE_URL}/en/contact)
`;

  return new Response(body, {
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
