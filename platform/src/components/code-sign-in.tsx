"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { useSitePreferences } from "./site-preferences";
import { ToastMessage } from "./toast-provider";
import { TwoFactorStep } from "./two-factor";
import { growthCopy } from "@/lib/growth-copy";
import { loginPath, safeNext } from "@/lib/safe-next";
import { phoneCopy } from "@/lib/phone-copy";
import { mergeBlockerText, type MergeBlocker } from "@/lib/account-merge-rules";
import { MergeSummaryView, previewWords, type MergeSummaryData } from "@/components/merge-preview";
import { translateMessage } from "@/lib/server-messages";
import { useReauth } from "./reauth-dialog";

const RESEND_SECONDS = 60;
const mergeWords = {
  uz: { title: "Sizda ikkita hisob bor", hint: "Bu raqam bitta hisobingizga, shu Telegram esa boshqasiga bog‘langan. Ularni birlashtirsangiz, buyurtmalar, hamyon, TEC va o‘qish natijalari raqam hisobiga o‘tadi; ikkinchi hisob yopiladi.", merge: "Hisoblarni birlashtirish", skip: "Hozircha yo‘q, raqam hisobiga kirish", failed: "Birlashtirib bo‘lmadi." },
  ru: { title: "У вас два аккаунта", hint: "Этот номер привязан к одному вашему аккаунту, а этот Telegram — к другому. Если объединить, заказы, кошелёк, TEC и результаты обучения перейдут в аккаунт с номером, второй аккаунт будет закрыт.", merge: "Объединить аккаунты", skip: "Не сейчас, войти в аккаунт с номером", failed: "Не удалось объединить." },
  en: { title: "You have two accounts", hint: "This number belongs to one of your accounts and this Telegram to another. Merging moves orders, wallet, TEC and learning results to the number's account and closes the other one.", merge: "Merge the accounts", skip: "Not now, sign in to the number's account", failed: "Could not merge." }
} as const;

type Step = "identify" | "code" | "password" | "twoFactor" | "choose" | "merge";

/** True for an Uzbek mobile number however it is typed: the only kind the Telegram check can confirm. */
function looksLikePhone(value: string): boolean {
  const digits = value.replace(/\D/g, "");
  return !value.includes("@") && (/^998\d{9}$/.test(digits) || /^\d{9}$/.test(digits));
}

/**
 * Phone sign-in and password reset, one step at a time: the number (or email), then only the code, then,
 * for a reset, the new password twice. Accounts with two-factor finish with the authenticator code.
 */
export function CodeSignIn({ purpose, next }: { purpose: "LOGIN" | "RESET"; next?: string }) {
  const { locale, t } = useSitePreferences();
  const c = growthCopy[locale].code;
  const pc = phoneCopy[locale];
  const router = useRouter();
  const login = purpose === "LOGIN";
  const [step, setStep] = useState<Step>("identify");
  const [identifier, setIdentifier] = useState("");
  const [isNew, setIsNew] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const [wait, setWait] = useState(0);
  const [telegramLink, setTelegramLink] = useState<string | null>(null);
  const [resetTicket, setResetTicket] = useState("");
  const [twoFactor, setTwoFactor] = useState("");
  const [merge, setMerge] = useState<{ ticket: string; blockers: MergeBlocker[]; summary?: MergeSummaryData } | null>(null);
  const pv = previewWords[locale];
  const mw = mergeWords[locale];
  const [choice, setChoice] = useState<{ ticket: string; name?: string } | null>(null);
  const [channels, setChannels] = useState<{ sms: boolean; email: boolean; telegram: boolean } | null>(null);

  useEffect(() => {
    fetch("/api/auth/otp").then(response => response.json()).then(setChannels).catch(() => {});
  }, []);
  useEffect(() => {
    if (wait <= 0) return;
    const timer = window.setTimeout(() => setWait(value => value - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [wait]);

  const phone = looksLikePhone(identifier);
  const telegramOption = Boolean(channels?.telegram) && phone;
  // Without SMS a phone can still be confirmed through Telegram; email needs the mailbox to be set up.
  const directOption = !channels || (phone ? channels.sms || channels.telegram : channels.email || channels.telegram);
  const available = !channels || (login ? channels.sms || channels.telegram : channels.sms || channels.email || channels.telegram);

  async function post(body: object) {
    const response = await fetch("/api/auth/otp", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      const message = data.code === "NO_CHANNEL" ? c.noChannel : data.code === "SEND_FAILED" ? c.sendFailed
        : data.code === "WRONG_CODE" ? c.wrongCode : data.code === "TICKET_EXPIRED" ? c.ticketExpired
          : data.code === "PASSWORD_MISMATCH" ? c.passwordsDiffer : data.error ?? t("requestFailed");
      throw Object.assign(new Error(message), { code: data.code as string | undefined });
    }
    return data;
  }
  async function run(task: () => Promise<void>) {
    if (busy) return;
    setBusy(true); setError("");
    try { await task(); } catch (issue) { setError(issue instanceof Error ? issue.message : t("requestFailed")); } finally { setBusy(false); }
  }

  const sendCode = (event?: FormEvent) => {
    event?.preventDefault();
    return run(async () => {
      const data = await post({ action: "request", purpose, identifier });
      setIsNew(Boolean(data.isNew));
      setTelegramLink(null);
      setNote(login
        ? data.via === "gateway" ? c.sentGateway : data.via === "sms" ? c.sentSms : data.via === "telegram" ? c.sentTelegram : data.via === "recent" ? c.recent : c.sentLogin
        : !phone && channels?.email ? c.sentEmail : c.sent);
      setWait(RESEND_SECONDS);
      setStep("code");
    });
  };

  const viaTelegram = () => run(async () => {
    const data = await post({ action: "telegram", purpose, identifier });
    setIsNew(Boolean(data.isNew));
    setTelegramLink(data.link);
    setNote(c.telegramWaiting);
    setStep("code");
    window.open(data.link, "_blank", "noopener");
  });

  const finish = (data: { twoFactor?: string }) => {
    if (typeof data.twoFactor === "string") { setTwoFactor(data.twoFactor); setStep("twoFactor"); return; }
    router.replace(safeNext(next, "/portal"));
    router.refresh();
  };

  const verifyCode = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    return run(async () => {
      const name = form.get("name") ? String(form.get("name")) : undefined;
      const data = await post({ action: "verify", purpose, identifier, code: String(form.get("code") ?? ""), ...(name ? { name } : {}) });
      if (!login && typeof data.ticket === "string") { setResetTicket(data.ticket); setStep("password"); return; }
      // The number sits unconfirmed on some account: the person decides, nothing is opened for them.
      if (login && data.choose && typeof data.ticket === "string") { setChoice({ ticket: data.ticket, name }); setStep("choose"); return; }
      // The number and this Telegram belong to two accounts of the same person: offer to merge them.
      if (login && data.merge && typeof data.ticket === "string") { setMerge({ ticket: data.ticket, blockers: Array.isArray(data.blockers) ? data.blockers : [] }); setStep("merge"); return; }
      finish(data);
    });
  };

  const savePassword = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const password = String(form.get("password") ?? "");
    const confirm = String(form.get("confirm") ?? "");
    if (password !== confirm) { setError(c.passwordsDiffer); return; }
    return run(async () => {
      try {
        finish(await post({ action: "reset", identifier, ticket: resetTicket, password, confirm }));
      } catch (issue) {
        if ((issue as { code?: string }).code === "TICKET_EXPIRED") { setStep("identify"); setResetTicket(""); }
        throw issue;
      }
    });
  };

  const openNewAccount = () => run(async () => {
    if (!choice) return;
    try {
      finish(await post({ action: "new-account", identifier, ticket: choice.ticket, ...(choice.name ? { name: choice.name } : {}) }));
    } catch (issue) {
      if ((issue as { code?: string }).code === "TICKET_EXPIRED") { setStep("identify"); setChoice(null); }
      throw issue;
    }
  });

  const restart = () => { setStep("identify"); setNote(""); setError(""); setTelegramLink(null); setResetTicket(""); setTwoFactor(""); setChoice(null); };
  const steps = login ? [c.stepIdentify, c.stepCode] : [c.stepIdentifyReset, c.stepCode, c.stepPassword];
  const stepIndex = step === "identify" ? 0 : step === "code" ? 1 : 2;

  if (step === "twoFactor") return <div className="container page-shell code-page">
    <section className="panel-card code-card"><TwoFactorStep ticket={twoFactor} onRestart={restart} onDone={landing => { router.replace(safeNext(next, safeNext(landing, "/portal"))); router.refresh(); }} /></section>
  </div>;

  return <div className="container page-shell code-page">
    <section className="panel-card code-card">
      <h1>{login ? c.loginTitle : c.resetTitle}</h1>
      <ol className="code-steps" aria-label={login ? c.loginTitle : c.resetTitle}>
        {steps.map((label, index) => <li key={label} className={index === stepIndex ? "is-current" : index < stepIndex ? "is-done" : ""} aria-current={index === stepIndex ? "step" : undefined}>{label}</li>)}
      </ol>
      <ToastMessage message={error} variant="error" />

      {step === "identify" && <>
        <p className="muted">{login ? c.loginHint : c.resetHint}</p>
        {!available && <p className="code-note" role="status">{c.unavailable}</p>}
        <form className="form" onSubmit={sendCode}>
          <div className="field"><label htmlFor="code-identifier">{login ? c.phone : c.identifier}</label>
            <input id="code-identifier" value={identifier} onChange={event => setIdentifier(event.target.value)} required minLength={5} maxLength={254} inputMode={login ? "tel" : "text"} autoComplete={login ? "tel" : "username"} placeholder={login ? "+998 90 123 45 67" : ""} autoFocus />
          </div>
          {directOption && <button className="button" type="submit" disabled={busy || !available}>{busy ? c.sending : c.send}</button>}
          {telegramOption && <>
            {directOption && <span className="code-or">{c.or}</span>}
            <button className="button secondary code-telegram" type="button" disabled={busy} onClick={() => void viaTelegram()}>{c.telegramGet}</button>
            <p className="small muted">{c.telegramHint}</p>
          </>}
        </form>
      </>}

      {step === "code" && <form className="form" onSubmit={verifyCode}>
        <p className="code-note" role="status">{note}</p>
        {telegramLink && <a className="button secondary" href={telegramLink} target="_blank" rel="noreferrer">{c.openTelegram}</a>}
        <div className="field"><label htmlFor="code-value">{c.code}</label>
          <input id="code-value" className="code-input" name="code" required inputMode="numeric" pattern="[0-9]{6}" maxLength={6} autoComplete="one-time-code" autoFocus />
        </div>
        {login && isNew && <div className="field"><label htmlFor="code-name">{c.name}</label><input id="code-name" name="name" minLength={2} maxLength={100} autoComplete="name" /></div>}
        <button className="button" type="submit" disabled={busy}>{busy ? c.checking : login ? c.confirm : c.verifyCode}</button>
        {!telegramLink && <button className="button ghost" type="button" disabled={wait > 0 || busy} onClick={() => void sendCode()}>{wait > 0 ? `${c.resendIn} (${wait})` : c.resend}</button>}
        <button className="text-link small code-change" type="button" onClick={restart}>{c.changeNumber}</button>
      </form>}

      {step === "choose" && <div className="form">
        <h2>{pc.chooseTitle}</h2>
        <p className="muted small">{pc.chooseHint}</p>
        <a className="button secondary" href={loginPath("/portal/settings/profile")}>{pc.oldAccount}</a>
        <p className="small muted">{pc.oldHint}</p>
        <button className="button" type="button" disabled={busy} onClick={() => void openNewAccount()}>{busy ? c.checking : pc.newAccount}</button>
      </div>}

      {step === "merge" && merge && <div className="form">
        <h2>{mw.title}</h2>
        <p className="muted small">{mw.hint}</p>
        {merge.blockers.length > 0 && <p className="notice error" role="alert">{merge.blockers.map(blocker => mergeBlockerText[locale][blocker]).join(" ")}</p>}
        {merge.summary && <MergeSummaryView summary={merge.summary} />}
        {/* The dry run first (nothing is saved); only then does the merge button work. */}
        {merge.blockers.length === 0 && !merge.summary && <button className="button secondary" type="button" disabled={busy} onClick={() => void run(async () => {
          const response = await fetch("/api/auth/merge", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ticket: merge.ticket, preview: true }) });
          const data = await response.json().catch(() => ({}));
          if (!response.ok) throw new Error(typeof data.error === "string" ? translateMessage(data.error, locale) : mw.failed);
          setMerge({ ...merge, blockers: Array.isArray(data.blockers) ? data.blockers : [], summary: data.summary });
        })}>{busy ? pv.previewing : pv.preview}</button>}
        {merge.blockers.length === 0 && merge.summary && <button className="button" type="button" disabled={busy} onClick={() => void run(async () => {
          const response = await fetch("/api/auth/merge", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ticket: merge.ticket }) });
          const data = await response.json().catch(() => ({}));
          if (!response.ok) throw new Error(typeof data.error === "string" ? translateMessage(data.error, locale) : mw.failed);
          finish(data);
        })}>{busy ? c.checking : mw.merge}</button>}
        <button className="button secondary" type="button" disabled={busy} onClick={() => void run(async () => {
          const response = await fetch("/api/auth/merge", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ticket: merge.ticket, decline: true }) });
          const data = await response.json().catch(() => ({}));
          if (!response.ok) throw new Error(typeof data.error === "string" ? translateMessage(data.error, locale) : mw.failed);
          finish(data);
        })}>{mw.skip}</button>
      </div>}

      {step === "password" && <form className="form" onSubmit={savePassword}>
        <h2>{c.passwordTitle}</h2>
        <p className="muted small">{c.passwordHint}</p>
        <div className="field"><label htmlFor="code-password">{c.newPassword}</label><input id="code-password" name="password" type="password" required minLength={8} maxLength={128} autoComplete="new-password" autoFocus /><small className="muted">{t("minimum8Characters")}</small></div>
        <div className="field"><label htmlFor="code-password-confirm">{c.confirmPassword}</label><input id="code-password-confirm" name="confirm" type="password" required minLength={8} maxLength={128} autoComplete="new-password" /></div>
        <button className="button" type="submit" disabled={busy}>{busy ? c.done : c.savePassword}</button>
      </form>}

      <Link className="text-link small" href={loginPath(next)}>{c.back}</Link>
    </section>
  </div>;
}

/** Lets a person connect their Telegram account, which is what lets the bot reach them at all. */
export function TelegramLinkCard({ staff = false }: { staff?: boolean }) {
  const { locale, t } = useSitePreferences();
  const c = growthCopy[locale].telegram;
  const [linked, setLinked] = useState<boolean | null>(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const { guarded, dialog } = useReauth();
  useEffect(() => {
    fetch("/api/telegram/link").then(response => response.ok ? response.json() : null).then(data => setLinked(data ? Boolean(data.linked) : false)).catch(() => setLinked(false));
  }, []);
  async function connect() {
    setBusy(true); setMessage("");
    try {
      const response = await guarded(() => fetch("/api/telegram/link", { method: "POST" }));
      const data = await response.json().catch(() => ({}));
      if (!response.ok || typeof data.link !== "string") { setMessage(response.status === 503 ? c.unavailable : typeof data.error === "string" ? translateMessage(data.error, locale) : t("requestFailed")); return; }
      window.open(data.link, "_blank", "noopener");
      setMessage(c.openLink);
    } catch {
      setMessage(t("serverUnavailable"));
    } finally {
      setBusy(false);
    }
  }
  async function disconnect() {
    setBusy(true);
    try {
      setMessage("");
      const response = await guarded(() => fetch("/api/telegram/link", { method: "DELETE" }));
      if (response.ok) { setLinked(false); return; }
      const data = await response.json().catch(() => ({}));
      setMessage(typeof data.error === "string" ? translateMessage(data.error, locale) : t("requestFailed"));
    } catch {
      setMessage(t("serverUnavailable"));
    } finally {
      setBusy(false);
    }
  }
  return <section className="telegram-card">
    <div><strong>{staff ? c.staffTitle : c.title}</strong><span>{linked ? c.connected : staff ? c.staffHint : c.hint}</span>{message && <span className="telegram-card-note" role="status">{message}</span>}</div>
    {linked
      ? <button className="button ghost" type="button" disabled={busy} onClick={() => void disconnect()}>{c.disconnect}</button>
      : <button className="button secondary" type="button" disabled={busy || linked === null} onClick={() => void connect()}>{c.connect}</button>}
    {dialog}
  </section>;
}
