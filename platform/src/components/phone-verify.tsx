"use client";

import { translateMessage } from "@/lib/server-messages";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useSitePreferences } from "./site-preferences";
import { SiteDialog } from "./site-dialog";
import { useReauth } from "./reauth-dialog";
import { phoneCopy } from "@/lib/phone-copy";

type Channels = { sms: boolean; telegram: boolean };

/**
 * Adding, proving or replacing the account's number in one dialog: the number, then a code sent to it (SMS or
 * Telegram, whichever works), then "Number added". Nothing is saved until the code is right, so closing the
 * dialog changes nothing and a proved number keeps working until the new one is proved. Customers and staff alike.
 */
export function PhoneDialog({ current, verified, onClose }: { current: string | null; verified: boolean; onClose: (notice: string | null) => void }) {
  const router = useRouter();
  const { locale, t } = useSitePreferences();
  const c = phoneCopy[locale];
  const { guarded, dialog } = useReauth();
  const [channels, setChannels] = useState<Channels | null>(null);
  // An old number that was never proved is offered for proving; a proved one is replaced by typing another.
  const [phone, setPhone] = useState(verified ? "" : current ?? "");
  const [step, setStep] = useState<"number" | "code" | "remove">("number");
  const [note, setNote] = useState("");
  const [link, setLink] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let live = true;
    fetch("/api/account/phone", { cache: "no-store" }).then(response => response.ok ? response.json() : null)
      .then(data => { if (live) setChannels(data ? { sms: Boolean(data.sms), telegram: Boolean(data.telegram) } : { sms: false, telegram: false }); })
      .catch(() => { if (live) setChannels({ sms: false, telegram: false }); });
    return () => { live = false; };
  }, []);

  async function call(body: object) {
    setBusy(true); setError("");
    try {
      const response = await guarded(() => fetch("/api/account/phone", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }));
      const data = await response.json().catch(() => ({}));
      // The number belongs to another account of this person: the merge offer appears in the settings.
      if (data.code === "MERGE_OFFERED") window.dispatchEvent(new Event("tecsecure-merge-offer"));
      if (!response.ok) {
        setError(data.code === "UNSUPPORTED_PHONE" ? c.unsupported : data.code === "REAUTH_REQUIRED" ? "" : typeof data.error === "string" ? translateMessage(data.error, locale) : t("requestFailed"));
        return null;
      }
      return data;
    } catch {
      setError(t("serverUnavailable"));
      return null;
    } finally {
      setBusy(false);
    }
  }

  async function send(action: "send" | "telegram") {
    const data = await call({ action, phone });
    if (!data) return;
    if (data.verified) { router.refresh(); onClose(c.attached); return; }
    if (action === "telegram" && typeof data.link === "string") {
      setLink(data.link); setNote(c.telegramWaiting);
      window.open(data.link, "_blank", "noopener");
    } else {
      setLink(null); setNote(data.via === "gateway" ? c.sentGateway : data.via === "recent" ? c.recent : c.sentSms);
    }
    setStep("code");
  }

  async function verify(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = await call({ action: "verify", phone, code: String(new FormData(event.currentTarget).get("code") ?? "") });
    if (data?.verified) { router.refresh(); onClose(c.attached); }
  }

  async function remove() {
    const data = await call({ action: "remove" });
    if (data) { router.refresh(); onClose(c.removed); }
  }

  const noChannel = channels !== null && !channels.sms && !channels.telegram;
  return <SiteDialog className="site-dialog cab-dialog" title={c.dialogTitle} onClose={() => { if (!busy) onClose(null); }}>
    {error && <p className="notice error" role="alert">{error}</p>}
    {step === "number" && <form className="form" onSubmit={event => { event.preventDefault(); void send(channels?.sms ? "send" : "telegram"); }}>
      <div className="field"><label htmlFor="phone-dialog-number">{c.number}</label>
        <input id="phone-dialog-number" type="tel" autoComplete="tel" inputMode="tel" required maxLength={40} placeholder="+998 90 123 45 67" value={phone} onChange={event => setPhone(event.target.value)} />
      </div>
      <p className="small muted">{verified && current ? c.keepOld : c.verifyHint}</p>
      {noChannel && <p className="notice" role="status">{c.noChannel}</p>}
      <div className="hero-actions">
        {channels?.sms && <button className="button" type="submit" disabled={busy || !phone.trim()}>{busy ? c.sending : c.sendCode}</button>}
        {channels?.telegram && <button className={channels.sms ? "button ghost" : "button"} type={channels.sms ? "button" : "submit"} disabled={busy || !phone.trim()} onClick={channels.sms ? () => void send("telegram") : undefined}>{c.viaTelegram}</button>}
        <button className="button ghost" type="button" disabled={busy} onClick={() => onClose(null)}>{c.cancel}</button>
      </div>
      {current && <button className="button ghost small" type="button" disabled={busy} onClick={() => { setError(""); setStep("remove"); }}>{c.remove}</button>}
    </form>}
    {step === "code" && <form className="form" onSubmit={verify}>
      {note && <p className="small muted" role="status">{note}</p>}
      {link && <a className="button secondary" href={link} target="_blank" rel="noreferrer">{c.openTelegram}</a>}
      <div className="field"><label htmlFor="phone-dialog-code">{c.code}</label>
        <input id="phone-dialog-code" className="code-input" name="code" required inputMode="numeric" pattern="[0-9]{6}" maxLength={6} autoComplete="one-time-code" />
      </div>
      <div className="hero-actions">
        <button className="button" type="submit" disabled={busy}>{busy ? c.checking : c.confirm}</button>
        <button className="button ghost" type="button" disabled={busy} onClick={() => { setStep("number"); setNote(""); setLink(null); setError(""); }}>{c.otherNumber}</button>
        <button className="button ghost" type="button" disabled={busy} onClick={() => onClose(null)}>{c.cancel}</button>
      </div>
    </form>}
    {step === "remove" && <div className="form">
      <p>{c.remove}: <strong>{current}</strong></p>
      <div className="hero-actions">
        <button className="button danger" type="button" disabled={busy} onClick={() => void remove()}>{c.removeConfirm}</button>
        <button className="button ghost" type="button" disabled={busy} onClick={() => setStep("number")}>{c.cancel}</button>
      </div>
    </div>}
    {dialog}
  </SiteDialog>;
}
