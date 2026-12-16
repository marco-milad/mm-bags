import type { NextConfig } from "next";
import { buildCsp } from "./lib/security/csp";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseHostname = supabaseUrl ? new URL(supabaseUrl).hostname : undefined;

/** Old product slugs now served by pp-silicone-3-piece-travel-set. */
const MERGED_TRAVEL_SETS = [
  "travel-set-pistachio",
  "travel-set-gray",
  "travel-set-pink",
  "travel-set-black-premium",
  "travel-set-blue-ocean",
  "travel-set-pink-light",
].join("|");

const nextConfig: NextConfig = {
  // Keep the chromium binary + puppeteer's native bindings out of the
  // serverless bundle. They're loaded at runtime by /admin/reports/export-pdf
  // via the @sparticuz/chromium serverless build; bundling them through
  // webpack would mangle the native code paths.
  serverExternalPackages: ["@sparticuz/chromium", "puppeteer-core", "sharp"],
  // serverExternalPackages alone is not enough: Vercel's output tracer
  // analyses static `require()` graphs, but @sparticuz/chromium resolves
  // its brotli-compressed binary (bin/chromium.br + bin/al2023.tar.br +
  // bin/fonts.tar.br + bin/swiftshader.tar.br) at runtime via path math
  // the tracer can't see. Without this explicit include the lambda
  // deploys with /var/task/node_modules/@sparticuz/chromium/bin missing
  // and every PDF render 500s with
  // `Error: The input directory ".../@sparticuz/chromium/bin" does not exist`.
  // Scoped to the only route that actually needs it.
  outputFileTracingIncludes: {
    "/admin/reports/export-pdf": [
      "./node_modules/@sparticuz/chromium/bin/**",
    ],
    // Sharp uses the new split-package layout: @img/sharp-linux-x64 is
    // the native binding (.node) and @img/sharp-libvips-linux-x64 ships
    // libvips-cpp.so.8.x. Both are platform-specific optional deps that
    // npm skips on a Windows dev box, so the lockfile is the only thing
    // that tells Vercel they exist. Even with the lockfile entries in
    // place, the tracer's static require()-graph walk doesn't see them
    // (sharp resolves the binary path at runtime), so the lambda boots
    // and then dies on first sharp() with ERR_DLOPEN_FAILED. Forcing
    // the include here, scoped to the only route that uses sharp, makes
    // both packages land at /var/task/node_modules/@img/* where sharp
    // expects them.
    "/api/admin/products/upload": [
      "./node_modules/@img/sharp-linux-x64/**",
      "./node_modules/@img/sharp-libvips-linux-x64/**",
    ],
  },
  images: {
    remotePatterns: [
      ...(supabaseHostname
        ? [
            {
              protocol: "https" as const,
              hostname: supabaseHostname,
              pathname: "/storage/v1/object/public/**",
            },
            // Supabase render-image (transform) endpoint. The custom
            // next/image loader (lib/images/supabase-loader.ts) rewrites
            // every Supabase product URL through this path so we get
            // on-demand WebP + per-breakpoint widths at the edge.
            {
              protocol: "https" as const,
              hostname: supabaseHostname,
              pathname: "/storage/v1/render/image/public/**",
            },
          ]
        : []),
      // Unsplash — used for hero, mood board, category cards, and product seed
      // images until real photography lands.
      { protocol: "https" as const, hostname: "images.unsplash.com" },
      // Shopify CDN — imported Milano product imagery from bsbags-eg.com.
      // Temporary; replace with images hosted on Supabase Storage before launch.
      { protocol: "https" as const, hostname: "cdn.shopify.com" },
      // Jumia Egypt CDN — imported women's bag imagery from jumia.com.eg.
      // Temporary; replace with images hosted on Supabase Storage before launch.
      { protocol: "https" as const, hostname: "eg.jumia.is" },
    ],
    // Custom loader: every `<Image>` runs through the Supabase
    // transform endpoint when the src is one of our own Storage URLs;
    // external URLs (Unsplash placeholders, etc.) are returned
    // unchanged. See lib/images/supabase-loader.ts for the rules.
    // `formats` is ignored when a custom loader is configured (the
    // built-in /_next/image optimiser is bypassed), but keeping the
    // declaration documents what we'd serve if we ever switched back.
    loader: "custom",
    loaderFile: "./lib/images/supabase-loader.ts",
    formats: ["image/avif", "image/webp"],
    // Trimmed from the default 8-step ladder. We're a mobile-first store
    // and cap our source images at 1600px on the long edge (see the
    // Supabase loader + the admin upload guardrail), so anything above
    // 1600 would just upscale and waste optimizer cache.
    deviceSizes: [360, 640, 750, 828, 1080, 1200, 1600],
    // Optimized results stay in the on-disk cache for a week so cold
    // compiles and slow first hits don't keep re-fetching from upstream.
    minimumCacheTTL: 60 * 60 * 24 * 7,
  },
  experimental: {
    // Default Sharp processing timeout is 7s — too tight for the larger Shopify
    // CDN PNGs (e.g. Calvin Klein 3-piece set, ~1.5MB), which produced 504s
    // through /_next/image. Bump to 30s.
    imgOptTimeoutInSeconds: 30,
  },
  // Security headers. The CSP is an allowlist policy without nonces (nonces
  // would make every page dynamic and lose ISR caching) — see
  // lib/security/csp.ts for exactly what it blocks and why.
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          {
            key: "Content-Security-Policy",
            value: buildCsp({
              supabaseOrigin: supabaseUrl ? new URL(supabaseUrl).origin : undefined,
              isDev: process.env.NODE_ENV === "development",
              isPreview: process.env.VERCEL_ENV === "preview",
              upgradeInsecure: process.env.VERCEL === "1",
            }),
          },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()",
          },
        ],
      },
    ];
  },
  async redirects() {
    return [
      { source: "/products/buy-it-now", destination: "/products/milano-silicone-310", permanent: true },
      { source: "/products/untitled-may26_19-58", destination: "/products/milano", permanent: true },
      { source: "/collections/all", destination: "/catalog", permanent: true },
      // Six colours of one PP-silicone 3-piece set, merged into one product
      // (owner, 2026-12-17). Variant ids moved with them, so ?variant= links
      // keep working on the merged page.
      {
        source: `/:locale(ar|en)/products/:slug(${MERGED_TRAVEL_SETS})`,
        destination: "/:locale/products/pp-silicone-3-piece-travel-set",
        permanent: true,
      },
      {
        source: `/products/:slug(${MERGED_TRAVEL_SETS})`,
        destination: "/products/pp-silicone-3-piece-travel-set",
        permanent: true,
      },
    ];
  },
};

export default nextConfig;
