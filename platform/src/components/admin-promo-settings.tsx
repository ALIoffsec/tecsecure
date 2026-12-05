"use client";

import { useEffect, useState } from "react";
import { useSitePreferences } from "./site-preferences";
import { formatMinor } from "@/lib/format";
import { defaultPromoSettings, PROMO_SCOPES, type PromoScope, type PromoSettings } from "@/lib/promo-rules";

const words = {
  uz: {
    title: "Birinchi xarid chegirmasi", enabled: "Yoqilgan (bosh sahifada karta chiqadi)", code: "Promokod", percent: "Foiz", max: "Eng ko‘p chegirma (so‘m)",
    scopes: "Qayerda ishlaydi", PRODUCT: "Mahsulotlar", SERVICE: "Xizmatlar", LEARNING: "Ta’lim (TEC)", save: "Saqlash", saved: "Saqlandi", failed: "Saqlab bo‘lmadi",
    used: (n: number, sum: string) => `Ishlatilgan: ${n} marta, jami chegirma ${sum}.`,
    note: "Chegirmani Tecsecure ko‘taradi: do‘kon ulushi to‘liq qoladi. Bir kishiga (hisob va tasdiqlangan telefon) bir marta."
  },
  ru: {
    title: "Скидка на первую покупку", enabled: "Включена (на главной показывается карточка)", code: "Промокод", percent: "Процент", max: "Максимальная скидка (сум)",
    scopes: "Где действует", PRODUCT: "Товары", SERVICE: "Услуги", LEARNING: "Обучение (TEC)", save: "Сохранить", saved: "Сохранено", failed: "Не удалось сохранить",
    used: (n: number, sum: string) => `Использован: ${n} раз, скидок всего ${sum}.`,
    note: "Скидку несёт Tecsecure: доля магазина не уменьшается. Один раз на человека (аккаунт и подтверждённый телефон)."
  },
  en: {
    title: "First-purchase discount", enabled: "On (the home page shows the card)", code: "Promo code", percent: "Percent", max: "Largest discount (so‘m)",
    scopes: "Where it works", PRODUCT: "Products", SERVICE: "Services", LEARNING: "Learning (TEC)", save: "Save", saved: "Saved", failed: "Could not save",
    used: (n: number, sum: string) => `Used ${n} times, ${sum} in discounts.`,
    note: "Tecsecure bears the discount: the shop's share stays whole. Once per person (account and verified phone)."
  }
} as const;

/** Admin → Company: the first-purchase promo code, percent, cap, on/off and where it applies. */
export function AdminPromoSettings() {
  const { locale } = useSitePreferences();
  const w = words[locale];
  const [settings, setSettings] = useState<PromoSettings>(defaultPromoSettings);
  const [maxSom, setMaxSom] = useState(String(defaultPromoSettings.maxMinor / 100));
  const [stats, setStats] = useState<{ used: number; spentMinor: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    fetch("/api/admin/promo", { cache: "no-store" }).then((response) => response.ok ? response.json() : Promise.reject(new Error()))
      .then((data: { settings: PromoSettings; used: number; spentMinor: number }) => { setSettings(data.settings); setMaxSom(String(data.settings.maxMinor / 100)); setStats({ used: data.used, spentMinor: data.spentMinor }); })
      .catch(() => setMessage(w.failed));
  }, [w.failed]);

  async function save() {
    setBusy(true); setMessage("");
    try {
      const maxMinor = Number(maxSom.replace(/\D/g, "") || 0) * 100;
      const response = await fetch("/api/admin/promo", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...settings, maxMinor }) });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(typeof data.error === "string" ? data.error : w.failed);
      setSettings(data.settings);
      setMessage(w.saved);
    } catch (issue) {
      setMessage(issue instanceof Error ? issue.message : w.failed);
    } finally {
      setBusy(false);
    }
  }

  return <details className="admin-records-accordion">
    <summary>{w.title}</summary>
    <div className="form">
      <label className="checkline"><input type="checkbox" checked={settings.enabled} onChange={(event) => setSettings({ ...settings, enabled: event.target.checked })} /> {w.enabled}</label>
      <div className="form-row">
        <div className="field"><label>{w.code}</label><input value={settings.code} maxLength={24} onChange={(event) => setSettings({ ...settings, code: event.target.value.toUpperCase() })} /></div>
        <div className="field"><label>{w.percent}</label><input type="number" min={1} max={90} value={settings.percent} onChange={(event) => setSettings({ ...settings, percent: Math.round(Number(event.target.value) || 0) })} /></div>
        <div className="field"><label>{w.max}</label><input inputMode="numeric" value={maxSom} onChange={(event) => setMaxSom(event.target.value)} /></div>
      </div>
      <fieldset className="admin-promo-scopes"><legend>{w.scopes}</legend>
        {PROMO_SCOPES.map((scope: PromoScope) => <label className="checkline" key={scope}><input type="checkbox" checked={settings.scopes[scope]} onChange={(event) => setSettings({ ...settings, scopes: { ...settings.scopes, [scope]: event.target.checked } })} /> {w[scope]}</label>)}
      </fieldset>
      <p className="small muted">{w.note}</p>
      {stats && <p className="small">{w.used(stats.used, formatMinor(stats.spentMinor, "UZS", locale))}</p>}
      <button type="button" className="button" disabled={busy} onClick={save}>{w.save}</button>
      {message && <p className="small" role="status">{message}</p>}
    </div>
  </details>;
}
