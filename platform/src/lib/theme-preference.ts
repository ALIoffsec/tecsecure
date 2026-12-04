/**
 * Which appearance a visitor chose, shared by the page bootstrap script (runs before paint) and the
 * preferences provider, so both reach the same answer and nothing flashes dark.
 *
 * Older code wrote `{"theme":"dark"}` into the preferences cookie by itself, as a default the visitor
 * never picked. From cookie version 2 the theme is written only when the visitor picks it in the menu
 * (`themeChosen: true`). A cookie without that mark keeps its language but its theme is ignored, so
 * returning visitors open in light mode like new ones. Pure, tested alone (theme-preference.test.ts).
 */
export type ThemeMode = "light" | "dark" | "system";
export const PREFERENCE_COOKIE_VERSION = 2;
export const THEME_STORAGE_KEY = "tecsecure-theme";
export const MOTION_STORAGE_KEY = "tecsecure-motion";
export const CONSENT_COOKIE = "tecsecure-cookie-consent";
export const PREFERENCE_COOKIE = "tecsecure-preferences";

const isTheme = (value: unknown): value is ThemeMode => value === "light" || value === "dark" || value === "system";

/** The theme the visitor picked (this device first, then a version-2 cookie), or null for "never picked". */
export function chosenTheme(cookie: unknown, stored: string | null): ThemeMode | null {
  if (isTheme(stored)) return stored;
  if (!cookie || typeof cookie !== "object") return null;
  const value = cookie as { v?: unknown; themeChosen?: unknown; theme?: unknown };
  if (value.v === PREFERENCE_COOKIE_VERSION && value.themeChosen === true && isTheme(value.theme)) return value.theme;
  return null;
}

/** The cookie body: the language always, the theme only when the visitor picked it. */
export function preferenceCookieValue(locale: string, theme: ThemeMode, themeChosen: boolean) {
  return themeChosen ? { v: PREFERENCE_COOKIE_VERSION, locale, theme, themeChosen: true } : { v: PREFERENCE_COOKIE_VERSION, locale };
}

/**
 * Runs in <head> before the page paints: motion switch, theme and language. Kept in step with
 * chosenTheme() above (the test runs both against the same cookies).
 */
export const preferenceBootstrapScript = `(()=>{const r=document.documentElement;try{if(localStorage.getItem("${MOTION_STORAGE_KEY}")==="off")r.dataset.motion="off"}catch{}try{const c=document.cookie.split("; ").find(x=>x.startsWith("${CONSENT_COOKIE}="))?.slice("${CONSENT_COOKIE}".length+1);const p=c==="all"?document.cookie.split("; ").find(x=>x.startsWith("${PREFERENCE_COOKIE}="))?.slice("${PREFERENCE_COOKIE}".length+1):null;const v=p?JSON.parse(decodeURIComponent(p)):{};let s=null;try{s=localStorage.getItem("${THEME_STORAGE_KEY}")}catch{}const ok=x=>x==="light"||x==="dark"||x==="system";const t=ok(s)?s:(v&&v.v===${PREFERENCE_COOKIE_VERSION}&&v.themeChosen===true&&ok(v.theme)?v.theme:"light");const l=v&&v.locale||"uz";const d=t==="system"?(window.matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"):t;r.dataset.theme=d;r.style.colorScheme=d;r.lang=["uz","ru","en"].includes(l)?l:"uz"}catch{r.dataset.theme="light";r.style.colorScheme="light"}})()`;
