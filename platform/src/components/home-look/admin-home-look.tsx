"use client";

import type { FormEvent } from "react";
import { useSitePreferences } from "@/components/site-preferences";
import { homeLookColors, homeLooks, isHomeLook, type HomeLook } from "@/lib/home-look";

const copy = {
  uz: {
    title: "Bosh sahifa ko‘rinishi", hint: "Faqat bosh sahifa o‘zgaradi. «Ko‘rib chiqish» saqlamasdan, faqat sizga yangi oynada ochadi. Saqlangan ko‘rinish mehmonlarga 1 daqiqagacha yetib boradi; oldingisiga istalgan payt qaytish mumkin.",
    names: { classic: "Oldingi", emerald: "Yashil", graphite: "Grafit" }, styles: { classic: "Hozirgacha bo‘lgan uslub", emerald: "Claymorphism", graphite: "Minimal mono" },
    preview: "Ko‘rib chiqish", save: "Ko‘rinishni saqlash"
  },
  ru: {
    title: "Вид главной страницы", hint: "Меняется только главная страница. «Посмотреть» открывает вид в новой вкладке, ничего не сохраняя. Сохранённый вид доходит до гостей в течение минуты; вернуть прежний можно в любой момент.",
    names: { classic: "Прежний", emerald: "Зелёный", graphite: "Графит" }, styles: { classic: "Стиль, который был до этого", emerald: "Клейморфизм", graphite: "Минимал-моно" },
    preview: "Посмотреть", save: "Сохранить вид"
  },
  en: {
    title: "Home page look", hint: "Only the home page changes. “Preview” opens a look in a new tab without saving it. A saved look reaches guests within a minute, and you can return to the original at any time.",
    names: { classic: "Original", emerald: "Green", graphite: "Graphite" }, styles: { classic: "The style used so far", emerald: "Claymorphism", graphite: "Minimal mono" },
    preview: "Preview", save: "Save look"
  }
} as const;

/** Admin → Site appearance: the home page's look, with a preview link for each so they can be compared before saving. */
export function AdminHomeLook({ saved, busy, onSubmit }: { saved?: string; busy: boolean; onSubmit: (event: FormEvent<HTMLFormElement>) => void }) {
  const { locale } = useSitePreferences();
  const c = copy[locale];
  const current: HomeLook = isHomeLook(saved) ? saved : "classic";
  return <section className="site-appearance home-look-settings">
    <h3>{c.title}</h3>
    <p className="small muted">{c.hint}</p>
    <form className="home-look-options" onSubmit={onSubmit}>
      {homeLooks.map((look) => <div className="home-look-option" key={look}>
        <label className="site-design-option">
          <input className="sr-only" type="radio" name="homeLook" value={look} defaultChecked={current === look} />
          {look === "classic"
            ? <span className="site-design-preview site-design-preview-liquid" aria-hidden="true"><span className="site-design-preview-top"><i /><i /><i /></span><span className="site-design-preview-line" /><span className="site-design-preview-line short" /></span>
            : <span className="site-design-preview home-look-swatch" aria-hidden="true">{homeLookColors[look].map((color, index) => <i key={color} style={{ background: color, flexGrow: [6, 3, 1][index] }} />)}</span>}
          <span className="site-design-option-title">{c.names[look]}</span>
          <span className="site-design-option-font">{c.styles[look]}</span>
        </label>
        <a className="text-link" href={`/?look=${look}`} target="_blank" rel="noopener">{c.preview}<span className="sr-only">: {c.names[look]}</span></a>
      </div>)}
      <button className="button site-design-save" disabled={busy}>{c.save}</button>
    </form>
  </section>;
}
