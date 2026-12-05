"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useSitePreferences } from "@/components/site-preferences";
import { useReauth } from "@/components/reauth-dialog";
import { mergeBlockerText, type MergeBlocker } from "@/lib/account-merge-rules";
import { translateMessage } from "@/lib/server-messages";
import { formatDate } from "@/lib/format";
import { MergeSummaryView, previewWords, type MergeSummaryData } from "@/components/merge-preview";

type Duplicate = { id: string; name: string; email: string | null; phone: string | null; createdAt: string; telegram: boolean; reason: "phone" | "namePhone" | "email"; blockers: MergeBlocker[] };

const words = {
  uz: { title: "Hisoblarni birlashtirish", none: "Dublikat topilmadi.", loading: "Qidirilmoqda…", reason: { phone: "bir xil telefon", namePhone: "ism va telefon", email: "bir xil email" }, merge: "Shu hisobga qo‘shish", confirm: (name: string) => `“${name}” hisobidagi buyurtmalar, arizalar, hamyon, TEC va o‘qish natijalari shu mijozga o‘tadi, u hisob yopiladi. Davom etasizmi?`, done: "Birlashtirildi.", failed: "Bajarib bo‘lmadi.", since: "ochilgan" },
  ru: { title: "Объединение аккаунтов", none: "Дубликаты не найдены.", loading: "Ищем…", reason: { phone: "тот же телефон", namePhone: "имя и телефон", email: "тот же email" }, merge: "Присоединить к этому", confirm: (name: string) => `Заказы, заявки, кошелёк, TEC и обучение аккаунта «${name}» перейдут этому клиенту, тот аккаунт будет закрыт. Продолжить?`, done: "Объединено.", failed: "Не удалось выполнить.", since: "создан" },
  en: { title: "Merge accounts", none: "No duplicates found.", loading: "Searching…", reason: { phone: "same phone", namePhone: "name and phone", email: "same email" }, merge: "Merge into this one", confirm: (name: string) => `Orders, requests, wallet, TEC and learning of “${name}” move to this customer and that account is closed. Continue?`, done: "Merged.", failed: "That did not work.", since: "opened" }
} as const;

/** Founders and admins: likely duplicates of this customer, each mergeable into this card (with the reason when not). */
export function AdminCustomerDuplicates({ customerId }: { customerId: string }) {
  const { locale } = useSitePreferences();
  const w = words[locale];
  const router = useRouter();
  const { guarded, dialog } = useReauth();
  const [items, setItems] = useState<Duplicate[] | null>(null);
  const [busy, setBusy] = useState("");
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [previews, setPreviews] = useState<Record<string, MergeSummaryData>>({});
  const pv = previewWords[locale];
  useEffect(() => {
    fetch(`/api/admin/crm/merge?customerId=${encodeURIComponent(customerId)}`, { cache: "no-store" })
      .then(response => response.ok ? response.json() : { duplicates: [] }).then(data => setItems(data.duplicates ?? [])).catch(() => setItems([]));
  }, [customerId]);

  // The dry run first (rolled back): only then does the merge button work for that row.
  async function preview(item: Duplicate) {
    setBusy(item.id); setMessage(null);
    const response = await fetch(`/api/admin/crm/merge?preview=1&keepId=${encodeURIComponent(customerId)}&dropId=${encodeURIComponent(item.id)}`, { cache: "no-store" }).catch(() => null);
    const data = await response?.json().catch(() => ({})) ?? {};
    setBusy("");
    if (!response?.ok) { setMessage({ ok: false, text: typeof data.error === "string" ? translateMessage(data.error, locale) : w.failed }); return; }
    if (data.summary) setPreviews(current => ({ ...current, [item.id]: data.summary }));
    else if (Array.isArray(data.blockers)) setItems(current => current?.map(entry => entry.id === item.id ? { ...entry, blockers: data.blockers } : entry) ?? null);
  }

  async function merge(item: Duplicate) {
    if (!window.confirm(w.confirm(item.name))) return;
    setBusy(item.id); setMessage(null);
    const response = await guarded(() => fetch("/api/admin/crm/merge", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ keepId: customerId, dropId: item.id }) })).catch(() => null);
    const data = await response?.json().catch(() => ({})) ?? {};
    setBusy("");
    if (!response?.ok) { setMessage({ ok: false, text: typeof data.error === "string" ? translateMessage(data.error, locale) : w.failed }); return; }
    setItems(current => current?.filter(entry => entry.id !== item.id) ?? null);
    setMessage({ ok: true, text: w.done });
    router.refresh();
  }

  return <section className="panel-card" aria-labelledby="crm-merge">
    <h2 id="crm-merge" className="crm-heading">{w.title}</h2>
    {message && <p className={`notice ${message.ok ? "" : "error"}`} role={message.ok ? "status" : "alert"}>{message.text}</p>}
    {items === null ? <p className="muted small">{w.loading}</p> : items.length === 0 ? <p className="muted small">{w.none}</p> : <ul className="cab-group">{items.map(item => <li key={item.id}>
      <div className="cab-group-row cab-setting-row is-static">
        <span className="cab-setting-text"><strong>{item.name}</strong><small>{[item.phone, item.email, item.telegram ? "Telegram" : null, `${w.since} ${formatDate(item.createdAt)}`, w.reason[item.reason]].filter(Boolean).join(" · ")}</small>
          {item.blockers.length > 0 && <small className="notice-inline">{item.blockers.map(blocker => mergeBlockerText[locale][blocker]).join(" ")}</small>}</span>
        <span className="cab-setting-action">{previews[item.id]
          ? <button type="button" className="button" disabled={Boolean(busy) || item.blockers.length > 0} onClick={() => void merge(item)}>{w.merge}</button>
          : <button type="button" className="button secondary" disabled={Boolean(busy) || item.blockers.length > 0} onClick={() => void preview(item)}>{busy === item.id ? pv.previewing : pv.preview}</button>}</span>
      </div>
      {previews[item.id] && <MergeSummaryView summary={previews[item.id]} />}
    </li>)}</ul>}
    {dialog}
  </section>;
}
