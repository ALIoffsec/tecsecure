"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { themeFonts, type ThemeStyle } from "@/lib/site-theme";
import { THEME_STORAGE_KEY } from "@/lib/theme-preference";

type Applied = { code: string; preview: boolean };
declare global { interface Window { tsTheme?: (saved?: string) => Applied } }

/** Sent on <html>'s window after a page change may have switched the theme on or off. */
export const THEME_EVENT = "tecsecure:theme";
/** Sent after a new theme is saved in the admin, so the desk itself changes without a reload. */
const SAVED_EVENT = "tecsecure:theme-saved";
export const announceSavedTheme = (code: string) => window.dispatchEvent(new CustomEvent(SAVED_EVENT, { detail: code }));

const words = {
  uz: { note: "Ko‘rib chiqish: faqat siz ko‘ryapsiz", exit: "Tugatish" },
  ru: { note: "Просмотр: видите только вы", exit: "Закончить" },
  en: { note: "Preview: only you see this", exit: "End preview" }
} as const;

/** Keeps the site theme right while moving between pages, loads its font, and shows a bar during a preview. */
export function SiteThemeSync() {
  const pathname = usePathname();
  const [preview, setPreview] = useState(false);
  const [locale, setLocale] = useState<keyof typeof words>("uz");
  const [saved, setSaved] = useState<string>();

  useEffect(() => {
    const onSaved = (event: Event) => setSaved((event as CustomEvent<string>).detail);
    window.addEventListener(SAVED_EVENT, onSaved);
    return () => window.removeEventListener(SAVED_EVENT, onSaved);
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    const themed = Boolean(root.dataset.skin);
    const applied = window.tsTheme?.(saved);
    if (!applied) return;
    if (themed && !applied.code) {
      // Back on the original look (a printed page, or the theme was taken off): the visitor's own light or dark choice again.
      let chosen: string | null = null;
      try { chosen = localStorage.getItem(THEME_STORAGE_KEY); } catch { /* private mode */ }
      const dark = chosen === "dark" || (chosen === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
      root.dataset.theme = dark ? "dark" : "light";
      root.style.colorScheme = root.dataset.theme;
    }
    if (applied.code) {
      document.querySelector('meta[name="theme-color"]')?.setAttribute("content", `#${applied.code.split("_")[1]}`);
      const font = themeFonts[applied.code.split("_")[0] as ThemeStyle];
      if (font && !document.querySelector(`link[data-theme-font="${font}"]`)) {
        const link = document.createElement("link");
        link.dataset.themeFont = font;
        link.rel = "stylesheet";
        link.href = `https://fonts.googleapis.com/css2?family=${font}&display=swap`;
        document.head.append(link);
      }
    }
    setPreview(applied.preview);
    setLocale(root.lang === "ru" || root.lang === "en" ? root.lang : "uz");
    window.dispatchEvent(new Event(THEME_EVENT));
  }, [pathname, saved]);

  if (!preview) return null;
  return <div className="theme-preview-bar" role="status">
    <span>{words[locale].note}</span>
    {/* A full load on purpose: the page is drawn again with the saved look. */}
    <a href="?theme=off">{words[locale].exit}</a>
  </div>;
}

/** Whether a site theme is on: the server's answer first, then what this tab really shows (a preview included). */
export function useThemed(saved: boolean) {
  const [themed, setThemed] = useState(saved);
  useEffect(() => {
    const read = () => setThemed(Boolean(document.documentElement.dataset.skin));
    read();
    window.addEventListener(THEME_EVENT, read);
    return () => window.removeEventListener(THEME_EVENT, read);
  }, []);
  return themed;
}
