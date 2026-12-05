"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { signIn } from "next-auth/react";
import { useSitePreferences } from "@/components/site-preferences";
import { useReauth } from "@/components/reauth-dialog";
import { mergeBlockerText, type MergeBlocker } from "@/lib/account-merge-rules";
import { translateMessage } from "@/lib/server-messages";
import { MergeSummaryView, previewWords, type MergeSummaryData } from "@/components/merge-preview";

const words = {
  uz: {
    offerTitle: "Sizning yana bir hisobingiz bor", via: { phone: "Shu raqam", telegram: "Shu Telegram", oauth: "Shu kirish xizmati", signin: "Shu raqam va Telegram" } as Record<string, string>,
    offerLine: (via: string, name: string) => `${via} “${name}” hisobiga bog‘langan. Birlashtirsangiz, buyurtmalar, arizalar, hamyon, TEC va o‘qish natijalari shu hisobga o‘tadi; ikkinchi hisob yopiladi.`,
    merge: "Hisoblarni birlashtirish", decline: "Kerak emas", merged: "Hisoblar birlashtirildi.", failed: "Bajarib bo‘lmadi.",
    connect: "Ulash", disconnect: "Uzish", connected: "ulangan", notConnected: "ulanmagan", linked: "Kirish usuli ulandi.", taken: "Bu kirish usuli boshqa hisobga tegishli.", busy: "Kutilmoqda…"
  },
  ru: {
    offerTitle: "У вас есть ещё один аккаунт", via: { phone: "Этот номер", telegram: "Этот Telegram", oauth: "Этот способ входа", signin: "Этот номер и Telegram" } as Record<string, string>,
    offerLine: (via: string, name: string) => `${via} привязан к аккаунту «${name}». Если объединить, заказы, заявки, кошелёк, TEC и результаты обучения перейдут сюда, второй аккаунт будет закрыт.`,
    merge: "Объединить аккаунты", decline: "Не нужно", merged: "Аккаунты объединены.", failed: "Не удалось выполнить.",
    connect: "Подключить", disconnect: "Отключить", connected: "подключён", notConnected: "не подключён", linked: "Способ входа подключён.", taken: "Этот способ входа принадлежит другому аккаунту.", busy: "Подождите…"
  },
  en: {
    offerTitle: "You have another account", via: { phone: "This number", telegram: "This Telegram", oauth: "This sign-in service", signin: "This number and Telegram" } as Record<string, string>,
    offerLine: (via: string, name: string) => `${via} belongs to the account “${name}”. Merging moves orders, requests, wallet, TEC and learning results here and closes the other account.`,
    merge: "Merge the accounts", decline: "No thanks", merged: "The accounts were merged.", failed: "That did not work.",
    connect: "Connect", disconnect: "Disconnect", connected: "connected", notConnected: "not connected", linked: "The sign-in method was connected.", taken: "This sign-in method belongs to another account.", busy: "Please wait…"
  }
} as const;

type Offer = { via: string; otherName: string; blockers: MergeBlocker[] };

/** The open offer to merge another account of this person into this one (after a number, Telegram or login was proved). */
export function MergeOfferBanner() {
  const { locale } = useSitePreferences();
  const w = words[locale];
  const router = useRouter();
  const { guarded, dialog } = useReauth();
  const [offer, setOffer] = useState<Offer | null>(null);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [summary, setSummary] = useState<MergeSummaryData | null>(null);
  const pv = previewWords[locale];
  const load = useCallback(() => {
    fetch("/api/auth/merge", { cache: "no-store" }).then(response => response.ok ? response.json() : null).then(data => setOffer(data?.offer ?? null)).catch(() => setOffer(null));
  }, []);
  useEffect(() => {
    load();
    window.addEventListener("tecsecure-merge-offer", load);
    return () => window.removeEventListener("tecsecure-merge-offer", load);
  }, [load]);

  // The dry run first (nothing is saved); only then does the merge button work.
  async function preview() {
    setBusy(true); setMessage(null);
    const response = await fetch("/api/auth/merge", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ preview: true }) }).catch(() => null);
    const data = await response?.json().catch(() => ({})) ?? {};
    setBusy(false);
    if (!response?.ok) { setMessage({ ok: false, text: typeof data.error === "string" ? translateMessage(data.error, locale) : w.failed }); return; }
    if (data.summary) setSummary(data.summary);
    else if (offer && Array.isArray(data.blockers)) setOffer({ ...offer, blockers: data.blockers });
  }

  async function answer(decline: boolean) {
    setBusy(true); setMessage(null);
    const request = () => fetch("/api/auth/merge", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(decline ? { decline: true } : {}) });
    const response = await (decline ? request() : guarded(request)).catch(() => null);
    const data = await response?.json().catch(() => ({})) ?? {};
    setBusy(false);
    if (!response?.ok) { setMessage({ ok: false, text: typeof data.error === "string" ? translateMessage(data.error, locale) : w.failed }); return; }
    setOffer(null);
    if (!decline) { setMessage({ ok: true, text: w.merged }); router.refresh(); }
  }

  if (!offer && !message) return dialog;
  return <section className="panel-card merge-offer" aria-live="polite">
    {message && <p className={`notice ${message.ok ? "" : "error"}`} role={message.ok ? "status" : "alert"}>{message.text}</p>}
    {offer && <>
      <h2>{w.offerTitle}</h2>
      <p className="muted">{w.offerLine(w.via[offer.via] ?? w.via.phone, offer.otherName)}</p>
      {offer.blockers.length > 0 && <p className="notice error">{offer.blockers.map(blocker => mergeBlockerText[locale][blocker]).join(" ")}</p>}
      {summary && <MergeSummaryView summary={summary} />}
      <div className="journey-actions">
        {offer.blockers.length === 0 && !summary && <button className="button secondary" type="button" disabled={busy} onClick={() => void preview()}>{busy ? pv.previewing : pv.preview}</button>}
        {offer.blockers.length === 0 && summary && <button className="button" type="button" disabled={busy} onClick={() => void answer(false)}>{busy ? w.busy : w.merge}</button>}
        <button className="button secondary" type="button" disabled={busy} onClick={() => void answer(true)}>{w.decline}</button>
      </div>
    </>}
    {dialog}
  </section>;
}

/** Connect or disconnect each configured OAuth service; the last way into the account cannot be removed (server check). */
export function OAuthConnections({ available, linked, returnTo = "/portal/settings/security" }: { available: { id: string; name: string }[]; linked: string[]; returnTo?: string }) {
  const { locale } = useSitePreferences();
  const w = words[locale];
  const router = useRouter();
  const params = useSearchParams();
  const { guarded, dialog } = useReauth();
  const [busy, setBusy] = useState("");
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  useEffect(() => {
    if (params.get("linked")) setMessage({ ok: true, text: w.linked });
    if (params.get("link") === "taken") setMessage({ ok: false, text: w.taken });
    if (params.get("merge")) window.dispatchEvent(new Event("tecsecure-merge-offer"));
  }, [params, w]);

  async function toggle(provider: string, connect: boolean) {
    setBusy(provider); setMessage(null);
    const response = await guarded(() => fetch("/api/auth/link-oauth", { method: connect ? "POST" : "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ provider }) })).catch(() => null);
    const data = await response?.json().catch(() => ({})) ?? {};
    if (!response?.ok) { setBusy(""); setMessage({ ok: false, text: typeof data.error === "string" ? translateMessage(data.error, locale) : w.failed }); return; }
    if (connect) { await signIn(provider, { callbackUrl: returnTo }); return; }
    setBusy(""); router.refresh();
  }

  if (!available.length) return dialog;
  return <>
    {message && <p className={`notice ${message.ok ? "" : "error"}`} role={message.ok ? "status" : "alert"}>{message.text}</p>}
    <ul className="cab-group">{available.map(provider => {
      const on = linked.includes(provider.id);
      return <li key={provider.id}><div className="cab-group-row cab-setting-row is-static">
        <span className="cab-setting-text"><strong>{provider.name}</strong><small>{on ? w.connected : w.notConnected}</small></span>
        <span className="cab-setting-action"><button type="button" className="button secondary" disabled={Boolean(busy)} onClick={() => void toggle(provider.id, !on)}>{busy === provider.id ? w.busy : on ? w.disconnect : w.connect}<span className="sr-only"> · {provider.name}</span></button></span>
      </div></li>;
    })}</ul>
    {dialog}
  </>;
}
