"use client";

import { createContext, ReactNode, useContext, useEffect, useMemo, useState } from "react";
import { Locale, MessageKey, messages } from "@/lib/messages";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { journeyCopy } from "@/lib/journey-copy";
import dynamic from "next/dynamic";
import { siteCopy } from "@/lib/site-copy";
import { featureCopy } from "@/lib/feature-copy";
import { growthCopy, seoFooterLinks } from "@/lib/growth-copy";
import { ANALYTICS_COOKIE } from "@/lib/analytics";
import { AnalyticsLoader, analyticsAvailable } from "./analytics-loader";
import { PUSH_ASKED_KEY, askPushPermission, iosNeedsHomeScreen, pushKey, pushSupported } from "@/lib/push-client";

type ThemeMode = "light" | "dark" | "system";
type TextOverrides = Partial<Record<Locale, Partial<Record<MessageKey, string>>>>;
type Preferences = {
  locale: Locale;
  theme: ThemeMode;
  setLocale: (locale: Locale) => void;
  setTheme: (theme: ThemeMode) => void;
  openCookieSettings: () => void;
  t: (key: MessageKey) => string;
};

const PreferencesContext = createContext<Preferences | null>(null);
const consentCookie = "tecsecure-cookie-consent";
const themeStorageKey = "tecsecure-theme";
const preferenceCookie = "tecsecure-preferences";
type CookieConsent = "essential" | "all";

function readCookie(name: string) {
  return document.cookie.split("; ").find((cookie) => cookie.startsWith(`${name}=`))?.slice(name.length + 1);
}

function writeCookie(name: string, value: string, maxAge = 31536000) {
  const secure = window.location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${name}=${value}; Path=/; Max-Age=${maxAge}; SameSite=Lax${secure}`;
}

export function SitePreferencesProvider({ children, overrides = {} }: { children: ReactNode; overrides?: TextOverrides }) {
  const [locale, setLocaleState] = useState<Locale>("uz");
  const [theme, setThemeState] = useState<ThemeMode>("light");
  const [ready, setReady] = useState(false);
  const [cookieConsent, setCookieConsent] = useState<CookieConsent | null>(null);
  const [pushOffer, setPushOffer] = useState<"none" | "ask" | "ios">("none");
  const [notifyChoice, setNotifyChoice] = useState(true);
  const [cookieSettingsOpen, setCookieSettingsOpen] = useState(false);
  const [cookieDetails, setCookieDetails] = useState(false);
  const [rememberChoice, setRememberChoice] = useState(true);
  const [analyticsOn, setAnalyticsOn] = useState(false);
  const [analyticsChoice, setAnalyticsChoice] = useState(false);

  useEffect(() => {
    const storedConsent = readCookie(consentCookie);
    const consent = storedConsent === "essential" || storedConsent === "all" ? storedConsent : null;
    setCookieConsent(consent);
    setAnalyticsOn(readCookie(ANALYTICS_COOKIE) === "1");
    if (consent !== "all" && readCookie(preferenceCookie)) writeCookie(preferenceCookie, "", 0);
    const preferenceValue = consent === "all" ? readCookie(preferenceCookie) : null;
    let cookiePreferences: Partial<{ locale: Locale; theme: ThemeMode }> = {};
    if (preferenceValue) {
      try {
        cookiePreferences = JSON.parse(decodeURIComponent(preferenceValue)) as typeof cookiePreferences;
      } catch {
        cookiePreferences = {};
      }
    }
    const savedLocale = cookiePreferences.locale;
    if (savedLocale === "uz" || savedLocale === "ru" || savedLocale === "en") setLocaleState(savedLocale);

    // A chosen appearance is kept on this device (like the motion switch); a first visit opens in light mode.
    let storedTheme: string | null = null;
    try { storedTheme = localStorage.getItem(themeStorageKey); } catch { storedTheme = null; }
    const savedTheme = storedTheme ?? cookiePreferences.theme;
    if (savedTheme === "light" || savedTheme === "dark" || savedTheme === "system") setThemeState(savedTheme);
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    document.documentElement.lang = locale;
    if (cookieConsent === "all") {
      writeCookie(preferenceCookie, encodeURIComponent(JSON.stringify({ locale, theme })));
    }
  }, [locale, theme, ready, cookieConsent]);

  useEffect(() => {
    if (!ready) return;
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const applyTheme = () => {
      const resolved = theme === "system" ? (media.matches ? "dark" : "light") : theme;
      document.documentElement.dataset.theme = resolved;
      document.documentElement.style.colorScheme = resolved;
      // The browser bar follows the page, so nothing flashes dark above a light page.
      document.querySelector('meta[name="theme-color"]')?.setAttribute("content", resolved === "dark" ? "#07111f" : "#f4f7fb");
    };
    applyTheme();
    media.addEventListener("change", applyTheme);
    if (cookieConsent === "all") {
      writeCookie(preferenceCookie, encodeURIComponent(JSON.stringify({ locale, theme })));
    }
    return () => media.removeEventListener("change", applyTheme);
  }, [theme, locale, ready, cookieConsent]);

  const value = useMemo<Preferences>(() => ({
    locale,
    theme,
    setLocale: setLocaleState,
    setTheme: (next: ThemeMode) => { try { localStorage.setItem(themeStorageKey, next); } catch { /* private mode: the choice lasts this visit */ } setThemeState(next); },
    openCookieSettings: () => { setCookieDetails(true); setRememberChoice(readCookie(consentCookie) !== "essential"); setAnalyticsChoice(readCookie(ANALYTICS_COOKIE) === "1"); setCookieSettingsOpen(true); },
    t: (key) => overrides[locale]?.[key] ?? messages[locale][key]
  }), [locale, theme, overrides]);

  function chooseCookieConsent(consent: CookieConsent, statistics: boolean, askPush = false) {
    // The browser prompt must open inside this click, before anything else happens.
    if (askPush) void askPushPermission(locale).finally(() => setPushOffer("none"));
    setCookieConsent(consent);
    writeCookie(consentCookie, consent);
    writeCookie(ANALYTICS_COOKIE, statistics ? "1" : "0");
    setAnalyticsOn(statistics);
    if (consent === "all") {
      writeCookie(preferenceCookie, encodeURIComponent(JSON.stringify({ locale, theme })));
    } else {
      writeCookie(preferenceCookie, "", 0);
    }
    setCookieSettingsOpen(false);
    setCookieDetails(false);
  }

  // Phone/computer notifications are offered in this panel only when the site has them switched on,
  // the browser supports them and has not been asked yet; on an iPhone outside the Home Screen, a hint.
  useEffect(() => {
    if (!(cookieConsent === null || cookieSettingsOpen)) return;
    let alive = true;
    void (async () => {
      let asked = false;
      try { asked = window.localStorage.getItem(PUSH_ASKED_KEY) === "1"; } catch { asked = false; }
      const key = await pushKey();
      if (!alive || !key) return;
      if (pushSupported() && Notification.permission === "default" && !asked) setPushOffer("ask");
      else if (!pushSupported() && iosNeedsHomeScreen()) setPushOffer("ios");
    })();
    return () => { alive = false; };
  }, [cookieConsent, cookieSettingsOpen]);

  const cookie = siteCopy[locale].cookie;
  const notify = pushWords[locale];
  const wantPush = pushOffer === "ask" && notifyChoice;
  const statistics = growthCopy[locale].analytics;
  const hasCounter = analyticsAvailable();
  return <PreferencesContext.Provider value={value}>
    {children}
    <AnalyticsLoader enabled={analyticsOn} />
    {(cookieConsent === null || cookieSettingsOpen) && (
      <div className="cookie-consent" role="dialog" aria-modal="false" aria-labelledby="cookie-consent-title" data-details={cookieDetails}>
        <div className="cookie-consent-head">
          <strong id="cookie-consent-title">{cookie.title}</strong>
          {cookieSettingsOpen && <button className="cookie-consent-close" type="button" aria-label={cookie.close} onClick={() => { setCookieSettingsOpen(false); setCookieDetails(false); }}>×</button>}
        </div>
        <p>{cookie.text}{hasCounter ? ` ${statistics.hint}` : ""}</p>
        {pushOffer === "ask" && <label className="cookie-option cookie-push">
          <div><strong>{notify.title}</strong><span>{notify.hint}</span></div>
          <input className="switch" type="checkbox" role="switch" checked={notifyChoice} onChange={event => setNotifyChoice(event.target.checked)} />
        </label>}
        {pushOffer === "ios" && <p className="cookie-note">{notify.ios}</p>}
        {cookieDetails && <div className="cookie-options">
          <div className="cookie-option">
            <div><strong>{cookie.necessary}</strong><span>{cookie.necessaryHint}</span></div>
            <span className="cookie-always">{cookie.always}</span>
          </div>
          <label className="cookie-option">
            <div><strong>{cookie.preferences}</strong><span>{cookie.preferencesHint}</span></div>
            <input className="switch" type="checkbox" role="switch" checked={rememberChoice} onChange={event => setRememberChoice(event.target.checked)} />
          </label>
          {hasCounter && <label className="cookie-option">
            <div><strong>{statistics.title}</strong><span>{statistics.hint}</span></div>
            <input className="switch" type="checkbox" role="switch" checked={analyticsChoice} onChange={event => setAnalyticsChoice(event.target.checked)} />
          </label>}
          <p className="cookie-note">{hasCounter ? statistics.none : cookie.none} <Link href="/privacy">{cookie.privacy}</Link></p>
        </div>}
        <div className="cookie-consent-actions">
          {cookieDetails
            ? <button className="button" type="button" onClick={() => chooseCookieConsent(rememberChoice ? "all" : "essential", hasCounter && analyticsChoice, wantPush)}>{cookie.save}</button>
            : <>
              <button className="button" type="button" onClick={() => chooseCookieConsent("all", hasCounter, wantPush)}>{cookie.acceptAll}</button>
              <button className="button ghost" type="button" onClick={() => chooseCookieConsent("essential", false)}>{cookie.essential}</button>
              <button className="cookie-customize" type="button" onClick={() => setCookieDetails(true)}>{cookie.customize}</button>
            </>}
        </div>
      </div>
    )}
  </PreferencesContext.Provider>;
}

export function useSitePreferences() {
  const value = useContext(PreferencesContext);
  if (!value) throw new Error("useSitePreferences must be used within SitePreferencesProvider");
  return value;
}

/**
 * For the error and 404 screens, which Next can render without the root layout (for example the 404 it
 * sends to a forged Server Action request). Null there instead of throwing, so the error page itself
 * does not fail; callers fall back to Uzbek.
 */
export function useOptionalSitePreferences(): Preferences | null {
  return useContext(PreferencesContext);
}

// The water band is its own chunk with its own stylesheet: nothing of it loads while the effect is off.
const FooterWater = dynamic(() => import("./footer-water"), { ssr: false });

export function SiteFooter({ effect = true }: { effect?: boolean }) {
  const { t, locale, openCookieSettings } = useSitePreferences();
  const c = journeyCopy[locale];
  const f = featureCopy[locale];
  const pathname = usePathname();
  // Inside the site the page should feel like an app: only the home page carries a full footer.
  // The water stays everywhere; only the columns of links belong to the home page.
  if (pathname !== "/") return (
    <footer className="footer feature-footer feature-footer-compact">
      {effect && <FooterWater />}
      <div className="feature-footer-body"><div className="container footer-compact-line">© {new Date().getFullYear()} Tecsecure</div></div>
    </footer>
  );
  return (
    <footer className="footer feature-footer">
      {effect && <FooterWater />}
      <div className="feature-footer-body">
        <div className="container footer-columns">
          <div className="footer-brand"><strong>Tecsecure</strong><span>{t("footerTagline")}</span></div>
          {seoFooterLinks[locale].length > 0 && <nav aria-label={growthCopy[locale].seoFooter}>
            <h2>{growthCopy[locale].seoFooter}</h2>
            {seoFooterLinks[locale].map(link => <Link href={link.href} key={link.href}>{link.title}</Link>)}
          </nav>}
          <nav aria-label={f.footerExplore}>
            <h2>{f.footerExplore}</h2>
            <Link href="/services">{c.services}</Link><Link href="/learning">{c.learning}</Link><Link href="/products">{c.shop}</Link><Link href="/work">{t("sitePortfolioTitle")}</Link>
          </nav>
          <nav aria-label={f.footerHelp}>
            <h2>{f.footerHelp}</h2>
            <Link href="/contact">{t("contact")}</Link><Link href="/terms">{c.delivery}</Link><Link href="/search">{c.search}</Link>
            <button className="footer-cookie-settings" onClick={openCookieSettings} type="button">{t("cookieSettings")}</button>
          </nav>
          <nav aria-label={f.footerCompany}>
            <h2>{f.footerCompany}</h2>
            <Link className="footer-join" href="/careers">{t("navCareers")}</Link><Link href="/privacy">{t("privacyPolicy")}</Link><Link href="/terms">{t("termsOfUse")}</Link><Link href="/staff/login">{t("staffLogin")}</Link>
          </nav>
        </div>
        <div className="container footer-inner">
          <span>© {new Date().getFullYear()} Tecsecure</span>
        </div>
      </div>
    </footer>
  );
}

export function LocalizedText({ id }: { id: MessageKey }) {
  const { t } = useSitePreferences();
  return <>{t(id)}</>;
}

export function CookieSettingsButton() {
  const { t, openCookieSettings } = useSitePreferences();
  return <button className="button ghost" type="button" onClick={openCookieSettings}>{t("cookieSettings")}</button>;
}

const pushWords = {
  uz: { title: "Bildirishnomalarni yoqish", hint: "Buyurtma, ariza va javoblar haqida telefon yoki kompyuterga xabar — sayt yopiq bo‘lsa ham.", ios: "iPhone’da bildirishnoma olish uchun: Safari’da «Ulashish» → «Ekranga qo‘shish», keyin saytni ekrandagi belgidan oching." },
  ru: { title: "Включить уведомления", hint: "Сообщения о заказах, заявках и ответах на телефон или компьютер — даже когда сайт закрыт.", ios: "Чтобы получать уведомления на iPhone: в Safari «Поделиться» → «На экран „Домой“», затем откройте сайт со значка на экране." },
  en: { title: "Turn on notifications", hint: "News about orders, requests and replies on your phone or computer — even with the site closed.", ios: "To get notifications on an iPhone: in Safari tap Share → Add to Home Screen, then open the site from that icon." }
} as const;

export const preferenceBootstrapScript = `(()=>{const r=document.documentElement;try{if(localStorage.getItem("tecsecure-motion")==="off")r.dataset.motion="off"}catch{}try{const c=document.cookie.split("; ").find(x=>x.startsWith("${consentCookie}="))?.slice("${consentCookie}".length+1);const p=c==="all"?document.cookie.split("; ").find(x=>x.startsWith("${preferenceCookie}="))?.slice("${preferenceCookie}".length+1):null;const v=p?JSON.parse(decodeURIComponent(p)):{};let s=null;try{s=localStorage.getItem("${themeStorageKey}")}catch{}const t=s||v.theme||"light";const l=v.locale||"uz";const d=t==="system"?(window.matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"):t;r.dataset.theme=d;r.style.colorScheme=d;r.lang=["uz","ru","en"].includes(l)?l:"uz"}catch{r.dataset.theme="light";r.style.colorScheme="light"}})()`;
