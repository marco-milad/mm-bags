import type { Metadata } from "next";
import { notFound } from "next/navigation";
import localFont from "next/font/local";
import { Navbar } from "@/components/layout/Navbar";
import { UrgencyBanner } from "@/components/layout/UrgencyBanner";
import { Footer } from "@/components/layout/Footer";
import { MobileBottomNav } from "@/components/layout/MobileBottomNav";
import { WhatsAppFAB } from "@/components/shared/WhatsAppFAB";
import { SocialBar } from "@/components/shared/SocialBar";
import { ScrollToTop } from "@/components/shared/ScrollToTop";
import { Toaster } from "sonner";
import { CartDrawer } from "@/components/cart/CartDrawer";
import { WishlistSync } from "@/components/wishlist/WishlistSync";
import { PageViewTracker } from "@/components/analytics/PageViewTracker";
import { ConsentBanner } from "@/components/analytics/ConsentBanner";
import { MarketingTags } from "@/components/analytics/MarketingTags";
import { SizeGuideFAB } from "@/components/size-guide/SizeGuideFAB";
import { direction, hasLocale, locales } from "@/lib/i18n-config";
import { getDictionary } from "@/lib/i18n";
import { getTopLevelCategoriesWithCounts } from "@/lib/queries/categories";
import { getMegaFeaturedItems } from "@/lib/queries/catalog";
import { SITE_DESCRIPTION_AR, SITE_URL } from "@/lib/seo/site";
import "../globals.css";

// Fonts are served from app/fonts, not fetched from Google at build time.
// next/font/google downloads every family on every build, so a single
// blip between the build machine and fonts.gstatic.com fails the whole
// deploy — which is exactly what happened on 2026-09-28 and left the
// site running 20-day-old code while nobody noticed, because data edits
// kept flowing through Supabase regardless.
//
// The files are the same woff2 subsets Google was serving (latin, or
// arabic for Tajawal), so nothing changes visually. Re-download them
// with scripts/fetch-fonts.mjs if a family ever needs new weights.

const cormorant = localFont({
  variable: "--font-cormorant",
  display: "swap",
  // Times New Roman is the closest metric source for a serif fallback,
  // standing in for the metric adjustment next/font/google derived on
  // its own.
  adjustFontFallback: "Times New Roman",
  src: [
    { path: "../fonts/cormorant-garamond-400.woff2", weight: "400", style: "normal" },
    { path: "../fonts/cormorant-garamond-500.woff2", weight: "500", style: "normal" },
    { path: "../fonts/cormorant-garamond-600.woff2", weight: "600", style: "normal" },
    { path: "../fonts/cormorant-garamond-700.woff2", weight: "700", style: "normal" },
  ],
});

const jost = localFont({
  variable: "--font-jost",
  display: "swap",
  adjustFontFallback: "Arial",
  // 4A-1: paints nothing on ar (default locale / primary market); still
  // loads on demand via CSS for the en body+badges. Keeps 26KB and one
  // request off every page's critical path.
  preload: false,
  // Variable font: one file covers the whole range.
  src: [{ path: "../fonts/jost-variable.woff2", weight: "100 900", style: "normal" }],
});

const tajawal = localFont({
  variable: "--font-tajawal",
  display: "swap",
  adjustFontFallback: "Arial",
  src: [
    { path: "../fonts/tajawal-400.woff2", weight: "400", style: "normal" },
    { path: "../fonts/tajawal-500.woff2", weight: "500", style: "normal" },
    { path: "../fonts/tajawal-700.woff2", weight: "700", style: "normal" },
    { path: "../fonts/tajawal-800.woff2", weight: "800", style: "normal" },
  ],
});

const jetbrainsMono = localFont({
  variable: "--font-jetbrains-mono",
  display: "swap",
  adjustFontFallback: "Arial",
  // 4A-1: ar prices use Arabic-Indic digits (U+0660-0669) which the
  // latin subset cannot paint, so this 40KB preload never draws a glyph
  // on ar pages. Loads on demand where latin monospace really renders.
  preload: false,
  src: [{ path: "../fonts/jetbrains-mono-variable.woff2", weight: "100 800", style: "normal" }],
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    // The store is in Tama, Sohag (two branches, since 1998) and ships to all
    // 27 governorates — the old "Cairo, Egypt" contradicted every page and
    // the Organization data, which confuses answer engines.
    // "(2M Bags)": the domain is 2mbags.com and people search "2m bags",
    // which never matched a page while the name only appeared as M.M Bags.
    default: "M.M Bags (2M Bags) مصر — شنط سفر وشنط ضهر | سوهاج وشحن لكل المحافظات",
    template: "%s · M.M Bags",
  },
  description: SITE_DESCRIPTION_AR,
  applicationName: "M.M Bags",
  authors: [{ name: "Marco Milad" }],
  creator: "Marco Milad",
  publisher: "M.M Bags",
  keywords: [
    "M.M Bags",
    "شنط سفر مصر",
    "شنط ظهر",
    "شنط مدارس",
    "شنط حريم",
    "شنط لاب توب",
    "شنط سفر سوهاج",
    "travel bags Egypt",
    "luggage Egypt cash on delivery",
  ],
  icons: {
    icon: [{ url: "/favicon.svg", type: "image/svg+xml" }],
    apple: "/favicon.svg",
  },
  openGraph: {
    siteName: "M.M Bags",
    type: "website",
    images: ["/api/og"],
  },
  // No site/creator handle: the store has no X account (owner, 2026-12-28).
  twitter: {
    card: "summary_large_image",
  },
  // Search Console / Bing Webmaster ownership tags (HTML-tag method — the
  // only one available on the vercel.app host, which has no DNS to edit).
  // Codes live in Vercel env vars; a redeploy picks them up.
  verification: {
    ...(process.env.GOOGLE_SITE_VERIFICATION
      ? { google: process.env.GOOGLE_SITE_VERIFICATION }
      : {}),
    ...(process.env.BING_SITE_VERIFICATION
      ? { other: { "msvalidate.01": process.env.BING_SITE_VERIFICATION } }
      : {}),
  },
};

export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

export default async function RootLayout({
  children,
  params,
}: LayoutProps<"/[locale]">) {
  const { locale } = await params;
  if (!hasLocale(locale)) notFound();

  const [t, megaCategories, megaFeatured] = await Promise.all([
    getDictionary(locale),
    getTopLevelCategoriesWithCounts(),
    // Narrow 7-column rows — these serialize into the client MegaMenu's
    // props on EVERY page, so they must not carry `select *` weight.
    getMegaFeaturedItems(),
  ]);
  const dir = direction(locale);

  return (
    <html
      lang={locale}
      dir={dir}
      className={`${cormorant.variable} ${jost.variable} ${tajawal.variable} ${jetbrainsMono.variable} h-full antialiased`}
    >
      {/* No preconnect to Google's font hosts: the fonts are served from
          this origin now, so those hints only cost every visitor a TLS
          handshake to a server the page never calls. */}
      <body className="min-h-full flex flex-col bg-[var(--color-bg)] text-[var(--color-text)]">
        <UrgencyBanner locale={locale} />
        <Navbar
          locale={locale}
          t={t.nav}
          brandName={t.brand.name}
          megaCategories={megaCategories}
          megaFeatured={megaFeatured}
        />
        {/* overflow-x-clip contains any horizontal-bleed sections (e.g.
            VideosStrip's negative-margin carousel) so the page can't
            sideways-scroll on mobile. Using `clip` instead of `hidden` so
            we don't establish a scroll container that would break sticky
            children. */}
        <main className="flex-1 overflow-x-clip pb-20 md:pb-0">{children}</main>
        <Footer locale={locale} t={t.footer} brand={t.brand} />
        <MobileBottomNav locale={locale} t={t.nav} />
        <WhatsAppFAB locale={locale} />
        <SizeGuideFAB locale={locale} />
        <SocialBar locale={locale} />
        <ScrollToTop locale={locale} />
        <CartDrawer locale={locale} />
        <WishlistSync />
        {/* top-center keeps toasts clear of MobileBottomNav and the FABs.
            Sonner's own CSS variables are pointed at the site tokens. */}
        <Toaster
          dir={dir}
          position="top-center"
          offset={16}
          mobileOffset={{ top: 12, left: 16, right: 16 }}
          style={
            {
              "--normal-bg": "var(--color-bg)",
              "--normal-text": "var(--color-text)",
              "--normal-border": "var(--color-border)",
              "--border-radius": "12px",
            } as React.CSSProperties
          }
          toastOptions={{
            style: { fontFamily: "inherit", fontSize: "14px" },
            actionButtonStyle: {
              background: "var(--color-primary)",
              color: "var(--color-text-inverse)",
              fontFamily: "inherit",
              fontSize: "12px",
              fontWeight: 600,
              // 44px tap target (mobile convention).
              padding: "0 16px",
              height: "44px",
              borderRadius: "9999px",
            },
          }}
        />
        <PageViewTracker />
        {/* Google Analytics + Meta Pixel: nothing loads without consent. */}
        <MarketingTags />
        {/* Reads its own cookie on the client. Deliberately NOT read here:
            calling cookies() in this layout would opt every route back into
            dynamic rendering and undo the eight prerendered content pages. */}
        <ConsentBanner locale={locale} />
      </body>
    </html>
  );
}
