"use client";

import { useState, type CSSProperties, type FormEvent } from "react";
import { useSitePreferences } from "@/components/site-preferences";
import { parseSiteTheme, siteThemeValue, themeCode, themePalettes, themeStyles, themeVariables, weakPairs, type SiteTheme, type ThemeStyle } from "@/lib/site-theme";

const copy = {
  uz: {
    title: "Uslub va rang", hint: "Avval uslubni, keyin uchta rangni tanlang. «Ko‘rib chiqish» saytni saqlamasdan, faqat sizga yangi oynada ochadi. Saqlangan mavzu mehmonlarga 1 daqiqagacha yetib boradi.",
    original: "Asl ko‘rinish", originalNote: "Hozirgacha bo‘lgan dizayn", styles: "Uslub", colors: "Ranglar: 60-30-10", ready: "Tayyor ranglar", own: "O‘z rangingiz",
    roles: ["60% · orqa fon", "30% · kartalar va rasmlar", "10% · tugmalar"], preview: "Ko‘rib chiqish", save: "Ko‘rinishni saqlash", sample: "Karta", buy: "Tugma",
    weakCards: "Orqa fon va karta ranglari juda yaqin: kartalar ajralib turmaydi.", weakButtons: "Tugma rangi fon yoki kartaga juda yaqin: tugma ko‘rinmay qolishi mumkin."
  },
  ru: {
    title: "Стиль и цвета", hint: "Сначала выберите стиль, затем три цвета. «Посмотреть» открывает сайт в новой вкладке только для вас, ничего не сохраняя. Сохранённая тема доходит до гостей в течение минуты.",
    original: "Исходный вид", originalNote: "Дизайн, который был до сих пор", styles: "Стиль", colors: "Цвета: 60-30-10", ready: "Готовые цвета", own: "Свои цвета",
    roles: ["60% · фон", "30% · карточки и фото", "10% · кнопки"], preview: "Посмотреть", save: "Сохранить вид", sample: "Карточка", buy: "Кнопка",
    weakCards: "Цвета фона и карточек слишком близки: карточки не выделяются.", weakButtons: "Цвет кнопок слишком близок к фону или карточкам: кнопку можно не заметить."
  },
  en: {
    title: "Style and colours", hint: "Pick a style first, then three colours. “Preview” opens the site in a new tab for you only, without saving. A saved theme reaches guests within a minute.",
    original: "Original look", originalNote: "The design used so far", styles: "Style", colors: "Colours: 60-30-10", ready: "Ready colours", own: "Your colours",
    roles: ["60% · background", "30% · cards and pictures", "10% · buttons"], preview: "Preview", save: "Save look", sample: "Card", buy: "Button",
    weakCards: "The background and card colours are too close: cards will not stand out.", weakButtons: "The button colour is too close to the background or cards: buttons may be missed."
  }
} as const;

export const themeStyleNames: Record<ThemeStyle, string> = {
  mono: "Minimal Mono", clay: "Claymorphism", glass: "Glassmorphism", skeuo: "Skeuomorphism", neumorph: "Neumorphism", brutal: "Neobrutalism", flat: "Flat",
  material: "Material", bento: "Bento", swiss: "Swiss", retro: "Retro 90s", neon: "Neon", paper: "Paper", outline: "Outline"
};

/** Admin → Site appearance: 14 styles drawn live in the chosen colours, ready colour sets and three colour fields. */
export function AdminThemePicker({ saved, busy, onSubmit }: { saved?: string; busy: boolean; onSubmit: (event: FormEvent<HTMLFormElement>) => void }) {
  const { locale } = useSitePreferences();
  const c = copy[locale];
  const start = parseSiteTheme(saved);
  const [style, setStyle] = useState<ThemeStyle | null>(start?.style ?? null);
  const [colors, setColors] = useState<SiteTheme["colors"]>(start?.colors ?? themePalettes[0].colors);
  const sample = (id: ThemeStyle) => {
    const code = themeCode({ style: id, colors });
    return <span className="theme-sample" data-skin={id} data-card-tone={code.split("_")[8]} style={themeVariables(code) as CSSProperties} aria-hidden="true">
      <span className="theme-sample-title">Aa</span><span className="theme-sample-card">{c.sample}<i>{c.buy}</i></span>
    </span>;
  };
  const weak = weakPairs({ style: style ?? "flat", colors });
  return <form className="theme-picker" onSubmit={onSubmit}>
    <h3>{c.title}</h3>
    <p className="small muted">{c.hint}</p>
    <input type="hidden" name="siteTheme" value={style ? siteThemeValue({ style, colors }) : ""} />
    <fieldset>
      <legend>{c.styles}</legend>
      <div className="theme-styles">
        <label className="theme-style"><input className="sr-only" type="radio" checked={style === null} onChange={() => setStyle(null)} />
          <span className="theme-sample is-original" aria-hidden="true"><i /><i /></span><strong>{c.original}</strong><small>{c.originalNote}</small></label>
        {themeStyles.map(id => <label className="theme-style" key={id}><input className="sr-only" type="radio" checked={style === id} onChange={() => setStyle(id)} />{sample(id)}<strong>{themeStyleNames[id]}</strong></label>)}
      </div>
    </fieldset>
    {style && <fieldset>
      <legend>{c.colors}</legend>
      <p className="small">{c.ready}</p>
      <div className="theme-palettes">{themePalettes.map(palette => <button type="button" key={palette.id} aria-pressed={palette.colors.every((color, index) => color === colors[index])} aria-label={palette.colors.join(", ")} title={palette.colors.join(" · ")} onClick={() => setColors(palette.colors)}>
        {palette.colors.map((color, index) => <i key={color} style={{ background: color, flexGrow: [6, 3, 1][index] }} />)}</button>)}</div>
      <p className="small">{c.own}</p>
      <div className="theme-colors">{colors.map((color, index) => <label key={index}><input type="color" value={color} onChange={event => setColors(colors.map((old, at) => at === index ? event.target.value : old) as SiteTheme["colors"])} /><span>{c.roles[index]}<b>{color.toUpperCase()}</b></span></label>)}</div>
      {weak.cards && <p className="small theme-warning" role="status">{c.weakCards}</p>}
      {weak.buttons && <p className="small theme-warning" role="status">{c.weakButtons}</p>}
    </fieldset>}
    <div className="theme-actions">
      <button className="button" disabled={busy}>{c.save}</button>
      <a className="button secondary" href={`/?theme=${style ? themeCode({ style, colors }) : "classic"}`} target="_blank" rel="noopener">{c.preview}</a>
    </div>
  </form>;
}
