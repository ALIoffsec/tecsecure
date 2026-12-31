"use client";

import { useState } from "react";
import { useSitePreferences } from "./site-preferences";
import { useLearningCatalog } from "./learning-catalog-context";
import { OrderedPicker } from "./admin-home-layout";
import { CertificateArt } from "./certificate-badge";
import { soloTicketTec } from "@/lib/practice-perks";
import { certificateArtName, type Locale3, type RoleCertification } from "@/lib/role-certifications";

type Lang = "uz" | "ru" | "en";
type Edit = Omit<RoleCertification, "slug" | "legacyExams">;

const words = {
  uz: {
    title: "Sertifikatlar", intro: "Sertifikatning hamma qismini shu yerda tahrirlang. Har bir matn uch tilda to‘ldirilishi kerak. Olingan sertifikatlar o‘zgarmaydi: ularda berilgan paytdagi nom va qisqartma qoladi.",
    acronym: "Qisqartma", name: "Nomi", role: "Kim uchun", description: "Tavsif", proves: "Nimani isbotlaydi", add: "Qo‘shish", remove: "O‘chirish",
    days: "Imtihon kunlari", tasks: "Vazifalar", deliverable: "Topshiriladi", pass: "O‘tish mezoni", attempts: "Urinishlar (bitta vaucherda)",
    price: "Narx (TEC) — bo‘sh bo‘lsa imtihon yopiq", solo: "Modulsiz bilet (TEC) — bo‘sh bo‘lsa 50% qimmat", result: "Natija muddati (ish kuni) — bo‘sh bo‘lishi mumkin", faq: "Savollar (FAQ)", question: "Savol", answer: "Javob",
    modules: "Talab qilinadigan modullar", labs: "Talab qilinadigan laboratoriyalar", badge: "Rasm ranglari va emblema", from: "Gradient boshi", to: "Gradient oxiri", ink: "Yozuv rangi", glow: "Nur rangi", emblem: "Emblema",
    emblems: { fortress: "Tarmoq qal’asi", tower: "Kuzatuv minorasi", lock: "Qulf va kalit", lens: "Ob’ektiv", plain: "Oddiy" } as Record<string, string>,
    status: "Holat", open: "Ochiq — imtihon boshlash mumkin", draft: "Qoralama — imtihon yopiq", save: "Saqlash", saving: "Saqlanmoqda…", saved: "Saqlandi.", failed: "Saqlab bo‘lmadi.", preview: "Ko‘rinish"
  },
  ru: {
    title: "Сертификаты", intro: "Здесь редактируются все части сертификата. Каждый текст нужно заполнить на трёх языках. Выданные сертификаты не меняются: у них остаются название и аббревиатура на момент выдачи.",
    acronym: "Аббревиатура", name: "Название", role: "Для кого", description: "Описание", proves: "Что подтверждает", add: "Добавить", remove: "Удалить",
    days: "Дней на экзамен", tasks: "Задания", deliverable: "Что сдаётся", pass: "Критерий сдачи", attempts: "Попытки (на один ваучер)",
    price: "Цена (TEC) — пусто, экзамен закрыт", solo: "Билет без модулей (TEC) — пусто, на 50% дороже", result: "Срок результата (рабочих дней) — можно оставить пустым", faq: "Вопросы (FAQ)", question: "Вопрос", answer: "Ответ",
    modules: "Обязательные модули", labs: "Обязательные лаборатории", badge: "Цвета и эмблема рисунка", from: "Начало градиента", to: "Конец градиента", ink: "Цвет надписей", glow: "Цвет свечения", emblem: "Эмблема",
    emblems: { fortress: "Сетевая крепость", tower: "Сторожевая башня", lock: "Замок и ключ", lens: "Объектив", plain: "Простая" } as Record<string, string>,
    status: "Статус", open: "Открыт — экзамен можно начать", draft: "Черновик — экзамен закрыт", save: "Сохранить", saving: "Сохраняем…", saved: "Сохранено.", failed: "Не удалось сохранить.", preview: "Вид"
  },
  en: {
    title: "Certificates", intro: "Edit every part of a certificate here. Every text needs all three languages. Certificates already issued do not change: they keep the name and acronym they were issued with.",
    acronym: "Acronym", name: "Name", role: "Who it is for", description: "Description", proves: "What it proves", add: "Add", remove: "Remove",
    days: "Exam days", tasks: "Tasks", deliverable: "What is handed in", pass: "Pass criteria", attempts: "Attempts (per voucher)",
    price: "Price (TEC) — empty keeps the exam closed", solo: "Ticket without the modules (TEC) — empty is 50% more", result: "Result within (working days) — may stay empty", faq: "Questions (FAQ)", question: "Question", answer: "Answer",
    modules: "Required modules", labs: "Required labs", badge: "Artwork colours and emblem", from: "Gradient start", to: "Gradient end", ink: "Text colour", glow: "Glow colour", emblem: "Emblem",
    emblems: { fortress: "Network fortress", tower: "Watchtower", lock: "Lock and key", lens: "Lens", plain: "Plain" } as Record<string, string>,
    status: "Status", open: "Open — the exam can start", draft: "Draft — the exam is closed", save: "Save", saving: "Saving…", saved: "Saved.", failed: "Could not save.", preview: "Preview"
  }
} as const;

const blank: Locale3 = { uz: "", ru: "", en: "" };

/** One three-language text: the language chosen above is edited, the others are kept. */
function Text3({ label, value, lang, onChange, area = false }: { label: string; value: Locale3; lang: Lang; onChange: (next: Locale3) => void; area?: boolean }) {
  return <label className="field"><span>{label} · {lang.toUpperCase()}{!value[lang].trim() && <span className="cab-warn-dot" aria-hidden="true" />}</span>
    {area ? <textarea maxLength={500} value={value[lang]} onChange={event => onChange({ ...value, [lang]: event.target.value })} />
      : <input maxLength={500} value={value[lang]} onChange={event => onChange({ ...value, [lang]: event.target.value })} />}
  </label>;
}

function Editor({ cert, labs }: { cert: RoleCertification; labs: { slug: string; title: string }[] }) {
  const { locale } = useSitePreferences();
  const w = words[locale];
  const catalog = useLearningCatalog();
  const [lang, setLang] = useState<Lang>(locale);
  const [edit, setEdit] = useState<Edit>(() => { const { slug: _slug, legacyExams: _legacy, ...rest } = cert; return rest; });
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const set = <K extends keyof Edit>(key: K, value: Edit[K]) => { setEdit(current => ({ ...current, [key]: value })); setMessage(null); };
  const number = (value: string) => value.trim() === "" ? null : Math.max(0, Math.round(Number(value)));

  async function save() {
    setBusy(true); setMessage(null);
    const response = await fetch(`/api/admin/certifications/${cert.slug}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(edit) }).catch(() => null);
    const data = await response?.json().catch(() => null);
    setBusy(false);
    setMessage(response?.ok ? { ok: true, text: w.saved } : { ok: false, text: data?.error ?? w.failed });
  }

  return <div className="admin-cert-editor">
    <div className="admin-cert-preview"><CertificateArt slug={cert.slug} acronym={edit.acronym || cert.acronym} name={certificateArtName(edit)} theme={edit.art} variant="card" /></div>
    <div className="segmented hl-langs" role="group" aria-label="Til">{(["uz", "ru", "en"] as const).map(item => <button type="button" key={item} aria-pressed={lang === item} onClick={() => setLang(item)}>{item.toUpperCase()}</button>)}</div>
    <div className="form">
      <label className="field"><span>{w.acronym}</span><input maxLength={6} value={edit.acronym} onChange={event => set("acronym", event.target.value.toUpperCase().replace(/[^A-Z]/g, ""))} /></label>
      <Text3 label={w.name} value={edit.title} lang={lang} onChange={value => set("title", value)} />
      <Text3 label={w.role} value={edit.role} lang={lang} onChange={value => set("role", value)} />
      <Text3 label={w.description} value={edit.description} lang={lang} onChange={value => set("description", value)} area />
      <fieldset className="hl-picker"><legend>{w.proves}</legend>
        {edit.proves.map((item, index) => <div className="admin-cert-row" key={index}>
          <Text3 label={`${index + 1}`} value={item} lang={lang} onChange={value => set("proves", edit.proves.map((old, at) => at === index ? value : old))} />
          <button type="button" className="button secondary small" disabled={edit.proves.length <= 1} onClick={() => set("proves", edit.proves.filter((_, at) => at !== index))}>{w.remove}</button>
        </div>)}
        <button type="button" className="button secondary small" disabled={edit.proves.length >= 8} onClick={() => set("proves", [...edit.proves, { ...blank }])}>{w.add}</button>
      </fieldset>
      <div className="form-row">
        <label className="field"><span>{w.days}</span><input type="number" min={1} max={30} value={edit.exam.days} onChange={event => set("exam", { ...edit.exam, days: Math.max(1, Math.round(Number(event.target.value) || 1)) })} /></label>
        <label className="field"><span>{w.attempts}</span><input type="number" min={1} max={5} value={edit.attempts} onChange={event => set("attempts", Math.min(5, Math.max(1, Math.round(Number(event.target.value) || 1))))} /></label>
      </div>
      <div className="form-row">
        <label className="field"><span>{w.price}</span><input type="number" min={0} value={edit.priceTec ?? ""} onChange={event => set("priceTec", number(event.target.value))} /></label>
        <label className="field"><span>{w.solo}</span><input type="number" min={1} value={edit.soloPriceTec ?? ""} placeholder={edit.priceTec ? String(soloTicketTec(edit.priceTec)) : ""} onChange={event => set("soloPriceTec", number(event.target.value))} /></label>
        <label className="field"><span>{w.result}</span><input type="number" min={1} max={60} value={edit.resultDays ?? ""} onChange={event => set("resultDays", number(event.target.value))} /></label>
      </div>
      <Text3 label={w.tasks} value={edit.exam.tasks} lang={lang} onChange={value => set("exam", { ...edit.exam, tasks: value })} area />
      <Text3 label={w.deliverable} value={edit.exam.deliverable} lang={lang} onChange={value => set("exam", { ...edit.exam, deliverable: value })} />
      <Text3 label={w.pass} value={edit.passCriteria} lang={lang} onChange={value => set("passCriteria", value)} area />
      <OrderedPicker label={w.modules} options={catalog.modules.map(module => ({ id: module.slug, label: module.title[locale] }))} value={edit.requiredModules} onChange={next => set("requiredModules", next)} />
      <OrderedPicker label={w.labs} options={labs.map(lab => ({ id: lab.slug, label: lab.title }))} value={edit.requiredLabs} onChange={next => set("requiredLabs", next)} />
      <fieldset className="hl-picker"><legend>{w.faq}</legend>
        {edit.faq.map((item, index) => <div className="admin-cert-row" key={index}>
          <div className="admin-cert-faq">
            <Text3 label={w.question} value={item.q} lang={lang} onChange={value => set("faq", edit.faq.map((old, at) => at === index ? { ...old, q: value } : old))} />
            <Text3 label={w.answer} value={item.a} lang={lang} onChange={value => set("faq", edit.faq.map((old, at) => at === index ? { ...old, a: value } : old))} area />
          </div>
          <button type="button" className="button secondary small" onClick={() => set("faq", edit.faq.filter((_, at) => at !== index))}>{w.remove}</button>
        </div>)}
        <button type="button" className="button secondary small" disabled={edit.faq.length >= 12} onClick={() => set("faq", [...edit.faq, { q: { ...blank }, a: { ...blank } }])}>{w.add}</button>
      </fieldset>
      <fieldset className="hl-picker"><legend>{w.badge}</legend>
        <div className="admin-cert-colors">
          {(["from", "to", "ink", "glow"] as const).map(key => <label className="field" key={key}><span>{w[key]}</span><input type="color" value={edit.art[key]} onChange={event => set("art", { ...edit.art, [key]: event.target.value })} /></label>)}
          <label className="field"><span>{w.emblem}</span><select value={edit.art.emblem} onChange={event => set("art", { ...edit.art, emblem: event.target.value as Edit["art"]["emblem"] })}>{Object.keys(w.emblems).map(key => <option key={key} value={key}>{w.emblems[key]}</option>)}</select></label>
        </div>
      </fieldset>
      <div className="segmented" role="group" aria-label={w.status}>
        <button type="button" aria-pressed={edit.status === "DRAFT"} onClick={() => set("status", "DRAFT")}>{w.draft}</button>
        <button type="button" aria-pressed={edit.status === "OPEN"} onClick={() => set("status", "OPEN")}>{w.open}</button>
      </div>
      <button type="button" className="button" disabled={busy} onClick={() => void save()}>{busy ? w.saving : w.save}</button>
      {message && <p className={`notice ${message.ok ? "success" : "error"}`} role={message.ok ? "status" : "alert"}>{message.text}</p>}
    </div>
  </div>;
}

/** Content staff edit the role certificates: one at a time, chosen from the tabs. */
export function AdminCertifications({ certs, labs }: { certs: RoleCertification[]; labs: { slug: string; title: string }[] }) {
  const { locale } = useSitePreferences();
  const w = words[locale];
  const [current, setCurrent] = useState(certs[0]?.slug ?? "");
  const cert = certs.find(item => item.slug === current);
  return <div className="container page-shell admin-certifications">
    <p className="muted">{w.intro}</p>
    <nav className="shop-cats" aria-label={w.title}>{certs.map(item => <button type="button" key={item.slug} className={`shop-chip${item.slug === current ? " is-active" : ""}`} aria-pressed={item.slug === current} onClick={() => setCurrent(item.slug)}>{item.acronym} · {item.status === "OPEN" ? w.open.split(" — ")[0] : w.draft.split(" — ")[0]}</button>)}</nav>
    {cert && <Editor key={cert.slug} cert={cert} labs={labs} />}
  </div>;
}
