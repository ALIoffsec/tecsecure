"use client";

import { FormEvent, useState } from "react";
import { useSitePreferences } from "@/components/site-preferences";
import { useReauth } from "@/components/reauth-dialog";
import { translateMessage } from "@/lib/server-messages";

const words = {
  uz: { newPassword: "Yangi parol (8+)", confirm: "Parolni takrorlang", save: "Parolni o‘rnatish", saving: "Saqlanmoqda…", mismatch: "Parollar bir xil emas.", failed: "Saqlab bo‘lmadi. Qayta urinib ko‘ring.", hint: "Eski parol so‘ralmaydi: davom etishdan oldin bu siz ekaningizni tasdiqlaysiz.", send: "Kodni emailga yuborish", sent: "Kod emailga yuborildi. Uni pastga yozing.", code: "Emaildagi kod", check: "Tasdiqlash", checked: "Email tasdiqlandi. Endi parol o‘rnatishingiz mumkin." },
  ru: { newPassword: "Новый пароль (8+)", confirm: "Повторите пароль", save: "Задать пароль", saving: "Сохраняем…", mismatch: "Пароли не совпадают.", failed: "Не удалось сохранить. Попробуйте ещё раз.", hint: "Старый пароль не нужен: перед сохранением вы подтвердите, что это вы.", send: "Отправить код на email", sent: "Код отправлен на email. Введите его ниже.", code: "Код из письма", check: "Подтвердить", checked: "Email подтверждён. Теперь можно задать пароль." },
  en: { newPassword: "New password (8+)", confirm: "Repeat the password", save: "Set the password", saving: "Saving…", mismatch: "The passwords do not match.", failed: "Not saved. Please try again.", hint: "No old password is needed: you confirm it is you before it is saved.", send: "Send a code to my email", sent: "The code was sent to your email. Type it below.", code: "Code from the email", check: "Confirm", checked: "Email confirmed. You can now set a password." }
} as const;

/** "Set a password" for an account opened by Telegram, phone or OAuth: new password twice, then the re-check. */
export function PasswordSetForm({ onDone }: { onDone: () => void }) {
  const { locale } = useSitePreferences();
  const w = words[locale];
  const { guarded, dialog } = useReauth();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const newPassword = String(data.get("newPassword") ?? "");
    const confirm = String(data.get("confirm") ?? "");
    if (newPassword !== confirm) { setError(w.mismatch); return; }
    setBusy(true); setError("");
    const response = await guarded(() => fetch("/api/auth/password", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ newPassword, confirm }) })).catch(() => null);
    const result = await response?.json().catch(() => ({})) ?? {};
    setBusy(false);
    if (!response?.ok) { setError(typeof result.error === "string" ? translateMessage(result.error, locale) : w.failed); return; }
    onDone();
  }

  return <form className="form" onSubmit={submit}>
    <p className="small muted">{w.hint}</p>
    <div className="field"><label htmlFor="set-new-password">{w.newPassword}</label><input id="set-new-password" name="newPassword" type="password" minLength={8} maxLength={128} autoComplete="new-password" required /></div>
    <div className="field"><label htmlFor="set-confirm-password">{w.confirm}</label><input id="set-confirm-password" name="confirm" type="password" minLength={8} maxLength={128} autoComplete="new-password" required /></div>
    {error && <p className="notice error" role="alert">{error}</p>}
    <button className="button" disabled={busy}>{busy ? w.saving : w.save}</button>
    {dialog}
  </form>;
}

/** Proves the account's email with a code, the step before a password can be set. */
export function EmailVerifyForm({ onDone }: { onDone: () => void }) {
  const { locale } = useSitePreferences();
  const w = words[locale];
  const [sent, setSent] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function call(body: object) {
    setBusy(true); setError("");
    const response = await fetch("/api/auth/email-verify", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);
    const result = await response?.json().catch(() => ({})) ?? {};
    setBusy(false);
    if (!response?.ok) { setError(typeof result.error === "string" ? translateMessage(result.error, locale) : w.failed); return null; }
    return result as { sent?: boolean; verified?: boolean };
  }

  if (done) return <p className="notice" role="status">{w.checked}</p>;
  return <form className="form" onSubmit={async event => {
    event.preventDefault();
    const code = String(new FormData(event.currentTarget).get("code") ?? "");
    const result = await call({ action: "confirm", code });
    if (result?.verified) { setDone(true); onDone(); }
  }}>
    <button type="button" className="button secondary" disabled={busy} onClick={async () => { const result = await call({ action: "send" }); if (result?.verified) { setDone(true); onDone(); } else if (result?.sent) setSent(true); }}>{w.send}</button>
    {sent && <p className="small muted" role="status">{w.sent}</p>}
    <div className="field"><label htmlFor="email-check-code">{w.code}</label><input id="email-check-code" name="code" inputMode="numeric" pattern="\d{6}" maxLength={6} autoComplete="one-time-code" required /></div>
    {error && <p className="notice error" role="alert">{error}</p>}
    <button className="button" disabled={busy || !sent}>{w.check}</button>
  </form>;
}
