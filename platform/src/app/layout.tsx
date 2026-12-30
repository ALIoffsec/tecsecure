import type { Metadata, Viewport } from "next";
import "./globals.css";
import "./journeys.css";
import "./liquid-glass.css";
import "./feature-effects.css";
import "./original-buttons.css";
import "./original-effects.css";
import "./store.css";
import "./admin.css";
import "./liquid-water.css";
import "./liquid-ui.css";
import "./liquid-search.css";
import "./growth.css";
import "./portal.css";
import "./services-cart.css";
import "./tma.css";
import "./site-refresh.css";
import "./site-theme.css";
import { Suspense } from "react";
import { SiteNav } from "@/components/site-nav";
import { NavProgress } from "@/components/nav-progress";
import { PushSync } from "@/components/push-sync";
import { PageBackLink } from "@/components/page-back-link";
import { FontLoader } from "@/components/font-loader";
import { SiteFooter, SitePreferencesProvider, preferenceBootstrapScript } from "@/components/site-preferences";
import { SiteBlocksRenderer, type SiteBlockRecord } from "@/components/site-block-manager";
import { prisma } from "@/lib/prisma";
import { toLearningModulePreview } from "@/lib/learning-catalog-data";
import { getPublishedLearningDocuments } from "@/lib/learning-content";
import { LearningCatalogProvider } from "@/components/learning-catalog-context";
import type { Locale, MessageKey } from "@/lib/messages";
import { isSiteDesign } from "@/lib/site-designs";
import { isPreviewMode } from "@/lib/preview-mode";
import { ServiceWorkerRegistration } from "@/components/service-worker-registration";
import { ToastProvider } from "@/components/toast-provider";
import { CurrencyProvider } from "@/components/currency-context";
import { ProductCompareProvider } from "@/components/product-compare";
import { SiteMotion } from "@/components/site-motion";
import { HelpPanel } from "@/components/help-panel";
import { siteContact } from "@/lib/site-contact-server";
import { defaultContact } from "@/lib/site-contact";
import { TelegramBridge } from "@/components/telegram-bridge";
import { SiteChrome } from "@/components/site-chrome";
import { siteOrigin } from "@/lib/site-origin";
import { HOME_LAYOUT_KEY, parseHomeLayout } from "@/lib/home-layout";
import { fontStylesheetFor } from "@/lib/site-fonts";
import { SITE_THEME_KEY, parseSiteTheme, themeBootstrapScript, themeCode } from "@/lib/site-theme";
import { SiteThemeSync } from "@/components/site-theme/site-theme-sync";

export const metadata: Metadata = {
  metadataBase: new URL(siteOrigin()),
  title: { default: "Tecsecure — IT va xavfsizlik yechimlari", template: "%s | Tecsecure" },
  description: "IT va xavfsizlik xizmatlari, amaliy ta’lim va uskunalar do‘koni — bitta Tecsecure platformasida.",
  robots: { index: true, follow: true },
  applicationName: "Tecsecure",
  manifest: "/manifest.webmanifest",
  appleWebApp: { title: "Tecsecure", capable: true },
  icons: {
    icon: [
      { url: "/icon.svg", type: "image/svg+xml" },
      { url: "/favicon-32x32.png", sizes: "32x32", type: "image/png" },
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icon.ico", sizes: "any" }
    ],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }]
  }
};

// A first visit opens in light mode; the bar colour follows a chosen dark mode from the page script.
export const viewport: Viewport = { themeColor: "#f4f7fb" };

export const dynamic = "force-dynamic";

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  // One round of queries for every page: site texts, blocks, design and the learning catalogue together.
  const [[content, siteBlocks, designSetting, layoutSetting, themeSetting], modules, paths, contact] = await Promise.all([
    isPreviewMode
      ? Promise.resolve([[], [] as SiteBlockRecord[], null, null, null] as const)
      : Promise.all([
        prisma.contentOverride.findMany({ select: { locale: true, key: true, value: true } }),
        prisma.siteBlock.findMany({ where: { enabled: true }, orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }] }),
        prisma.siteSetting.findUnique({ where: { key: "siteDesign" }, select: { value: true } }),
        // The home layout also holds the footer effect switch (admin → Site blocks).
        prisma.siteSetting.findUnique({ where: { key: HOME_LAYOUT_KEY }, select: { value: true } }),
        prisma.siteSetting.findUnique({ where: { key: SITE_THEME_KEY }, select: { value: true } })
      ]),
    getPublishedLearningDocuments("module"),
    getPublishedLearningDocuments("path"),
    // The chat's call and Telegram buttons use the numbers saved in admin (the first phone), else the defaults.
    isPreviewMode ? Promise.resolve({ phone: defaultContact.phone, telegram: defaultContact.telegram.replace(/^@/, "") }) : siteContact()
  ]);
  const design = isSiteDesign(designSetting?.value) ? designSetting.value : "liquid";
  const theme = parseSiteTheme(themeSetting?.value);
  const footerEffect = parseHomeLayout(layoutSetting?.value).footerEffect;
  const learningCatalog = { modules: modules.map(toLearningModulePreview), paths };
  const overrides: Partial<Record<Locale, Partial<Record<MessageKey, string>>>> = {};
  for (const item of content) {
    if (item.locale === "uz" || item.locale === "ru" || item.locale === "en") {
      const localeOverrides = overrides[item.locale] ?? (overrides[item.locale] = {});
      localeOverrides[item.key as MessageKey] = item.value;
    }
  }
  return (
    <html lang="uz" data-design={design} data-material="liquid" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <script dangerouslySetInnerHTML={{ __html: preferenceBootstrapScript }} />
        <script dangerouslySetInnerHTML={{ __html: themeBootstrapScript(theme ? themeCode(theme) : "") }} />
        <noscript><link rel="stylesheet" href={fontStylesheetFor(design)} /></noscript>
      </head>
      <body id="app-shell">
        <ServiceWorkerRegistration />
        <FontLoader />
        <SiteThemeSync />
        <SiteChrome><SiteMotion /></SiteChrome>
        <SitePreferencesProvider overrides={overrides}>
          <CurrencyProvider>
            <ToastProvider>
              <LearningCatalogProvider data={learningCatalog}>
                <ProductCompareProvider>
                <TelegramBridge />
                <Suspense fallback={null}><NavProgress /><PushSync /></Suspense>
                <SiteChrome><SiteNav /><PageBackLink /></SiteChrome>
                <main id="main-content" tabIndex={-1}>{children}</main>
                <SiteChrome outsideAdmin><SiteBlocksRenderer blocks={siteBlocks} /><SiteFooter effect={footerEffect} /><HelpPanel contact={contact} /></SiteChrome>
                </ProductCompareProvider>
              </LearningCatalogProvider>
            </ToastProvider>
          </CurrencyProvider>
        </SitePreferencesProvider>
      </body>
    </html>
  );
}
