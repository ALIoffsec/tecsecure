/**
 * Site theme (admin → Site appearance): one of 14 styles and three colours used 60-30-10.
 *
 *   60  page background     30  cards and pictures     10  buttons
 *
 * A theme is saved as "style_60_30_10" (hex without #). Pages receive the full code, which adds the text
 * colours and tones worked out here, so the script in <head> only has to copy values before the first paint.
 * Without a saved theme the site keeps its original look. The styles themselves are in app/site-theme.css.
 */
export const SITE_THEME_KEY = "siteTheme";
export const THEME_PREVIEW_KEY = "tecsecure-theme-preview";

export const themeStyles = ["mono", "clay", "glass", "skeuo", "neumorph", "brutal", "flat", "material", "bento", "swiss", "retro", "neon", "paper", "outline"] as const;
export type ThemeStyle = (typeof themeStyles)[number];
export type SiteTheme = { style: ThemeStyle; colors: [string, string, string] };

/** Ready colour sets, in 60-30-10 order. The first two are the owner's. */
export const themePalettes: { id: string; colors: [string, string, string] }[] = [
  { id: "emerald", colors: ["#04341f", "#f8f3ea", "#fd6816"] },
  { id: "graphite", colors: ["#20232a", "#ffffff", "#ff2d55"] },
  { id: "navy", colors: ["#0b1f3f", "#f3f6fb", "#ffb703"] },
  { id: "plum", colors: ["#2b1230", "#fbf1f4", "#ff7a59"] },
  { id: "ink", colors: ["#101214", "#e9edf0", "#b6f03c"] },
  { id: "sand", colors: ["#efe6d6", "#24352b", "#e4572e"] },
  { id: "sky", colors: ["#e6eff8", "#12305a", "#ff8a1f"] },
  { id: "snow", colors: ["#f4f5f7", "#1c1f26", "#1fa971"] }
];

const SAVED = /^([a-z]+)_([0-9a-f]{6})_([0-9a-f]{6})_([0-9a-f]{6})$/;
export const THEME_CODE = /^[a-z]+(_[0-9a-f]{6}){6}_(dark|light)_(dark|light)$/;
const isStyle = (value: string): value is ThemeStyle => themeStyles.some(style => style === value);

export function parseSiteTheme(value: string | null | undefined): SiteTheme | null {
  const match = SAVED.exec(value ?? "");
  return match && isStyle(match[1]) ? { style: match[1], colors: [`#${match[2]}`, `#${match[3]}`, `#${match[4]}`] } : null;
}

export const siteThemeValue = ({ style, colors }: SiteTheme) => [style, ...colors.map(color => color.slice(1).toLowerCase())].join("_");

export function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5].map(at => parseInt(hex.slice(at, at + 2), 16) / 255).map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4);
  return .2126 * r + .7152 * g + .0722 * b;
}
export function contrast(a: string, b: string) {
  const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (high + .05) / (low + .05);
}

/** Text on a colour: the more readable of the palette's own colours; black or white only when neither can be read. */
function ink(on: string, choices: string[]) {
  const best = (list: string[]) => list.reduce((a, b) => contrast(on, b) > contrast(on, a) ? b : a);
  const own = best(choices);
  return contrast(on, own) >= 4.3 ? own : best([own, "#000000", "#ffffff"]);
}
const tone = (hex: string) => luminance(hex) < .2 ? "dark" : "light";

/** The full code: style, 60, 30, 10, the text colour on each of them, and whether 60 and 30 are dark or light. */
export function themeCode({ style, colors: [c60, c30, c10] }: SiteTheme) {
  const inks = [ink(c60, [c30]), ink(c30, [c60]), ink(c10, [c60, c30])];
  return [style, ...[c60, c30, c10, ...inks].map(color => color.slice(1).toLowerCase()), tone(c60), tone(c30)].join("_");
}

/** The CSS variables of a full code (the same names the <head> script sets). */
export function themeVariables(code: string): Record<string, string> {
  const part = code.split("_");
  return Object.fromEntries(["--l60", "--l30", "--l10", "--ink60", "--ink30", "--ink10"].map((name, index) => [name, `#${part[index + 1]}`]));
}

/** Colour pairs that are hard to tell apart, for a warning in the picker. */
export function weakPairs({ colors: [c60, c30, c10] }: SiteTheme) {
  // Buttons stand out by hue as well as lightness (lime on white), so they are compared as whole colours.
  const apart = (a: string, b: string) => Math.hypot(...[1, 3, 5].map(at => parseInt(a.slice(at, at + 2), 16) - parseInt(b.slice(at, at + 2), 16)));
  return { cards: contrast(c60, c30) < 3, buttons: apart(c10, c60) < 90 || apart(c10, c30) < 90 };
}

/** The theme covers the whole system: site, cabinet, staff desk and Telegram apps. Only printed pages keep the original look. */
const EXCLUDED = /\/invoice$|\/card$/;

/**
 * Runs in <head> after the light/dark script: `?theme=<code>` previews a theme in this tab only
 * (`?theme=off` ends it), otherwise the saved theme is used. Available as window.tsTheme() so moving
 * between pages (site-theme-sync.tsx) gives the same answer; given a code, it takes that as the saved theme.
 */
export const themeBootstrapScript = (saved: string) => `(()=>{let S=${JSON.stringify(saved)};const r=document.documentElement,K="${THEME_PREVIEW_KEY}",ok=${THEME_CODE};window.tsTheme=n=>{if(n!==undefined)S=n;let c=S,p=false;try{const q=new URLSearchParams(location.search).get("theme");if(q==="off")sessionStorage.removeItem(K);else if(q&&(ok.test(q)||q==="classic"))sessionStorage.setItem(K,q);const v=sessionStorage.getItem(K);if(v){p=true;c=v==="classic"?"":v}}catch{}const v=["--l60","--l30","--l10","--ink60","--ink30","--ink10"];if(${EXCLUDED}.test(location.pathname)||!ok.test(c)){delete r.dataset.skin;delete r.dataset.skinTone;delete r.dataset.cardTone;v.forEach(n=>r.style.removeProperty(n));return{code:"",preview:p}}const a=c.split("_");r.dataset.skin=a[0];r.dataset.skinTone=a[7];r.dataset.cardTone=a[8];v.forEach((n,i)=>r.style.setProperty(n,"#"+a[i+1]));r.dataset.theme=a[7];r.style.colorScheme=a[7];return{code:c,preview:p}};window.tsTheme()})()`;

/** Google Fonts of each style; all of them have Uzbek Latin and Cyrillic. Styles not listed use system fonts. */
export const themeFonts: Partial<Record<ThemeStyle, string>> = {
  mono: "JetBrains+Mono:wght@400;500;600;700",
  clay: "Nunito:wght@400;600;700;800",
  glass: "Manrope:wght@400;500;600;700;800",
  neumorph: "Nunito:wght@400;600;700;800",
  brutal: "Rubik:wght@400;500;700;900",
  flat: "Montserrat:wght@400;500;600;700;800",
  material: "Roboto:wght@400;500;700",
  bento: "Onest:wght@400;500;600;700;800",
  swiss: "Inter:wght@400;500;600;700;800",
  neon: "Exo+2:wght@400;500;600;700;800",
  paper: "Lora:wght@400;500;600;700",
  outline: "IBM+Plex+Sans:wght@400;500;600;700"
};
