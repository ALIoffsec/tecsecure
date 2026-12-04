"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useSitePreferences } from "@/components/site-preferences";
import { SiteDialog } from "@/components/site-dialog";

const words = {
  uz: { ask: "Hisobdan chiqasizmi?", line: "Keyingi safar telefon yoki pochta orqali qayta kirasiz.", yes: "Chiqish", no: "Bekor qilish", busy: "Chiqilmoqda…" },
  ru: { ask: "Выйти из аккаунта?", line: "В следующий раз войдёте снова по телефону или почте.", yes: "Выйти", no: "Отмена", busy: "Выходим…" },
  en: { ask: "Sign out?", line: "Next time you sign in again with your phone or email.", yes: "Sign out", no: "Cancel", busy: "Signing out…" }
} as const;

/** "Sign out" as a plain red row at the end of a grouped menu (the profile, the admin side menu), with a confirmation dialog. */
export function SignOutRow({ redirectTo = "/login", className = "cab-group-row cab-sign-out" }: { redirectTo?: string; className?: string } = {}) {
  const { locale, t } = useSitePreferences();
  const w = words[locale];
  const router = useRouter();
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function signOut() {
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/auth/logout", { method: "POST" });
      if (!response.ok) { setError(t("signOutFailed")); return; }
      router.replace(redirectTo);
      router.refresh();
    } catch {
      setError(t("signOutFailed"));
    } finally {
      setBusy(false);
    }
  }

  return <>
    <button type="button" className={className} onClick={() => setAsking(true)}>{t("logoutAccount")}</button>
    {asking && <SiteDialog title={w.ask} className="site-dialog cab-confirm" onClose={() => { if (!busy) setAsking(false); }}>
      <p className="muted">{w.line}</p>
      {error && <p className="notice error" role="alert">{error}</p>}
      <div className="journey-actions">
        <button type="button" className="button danger" disabled={busy} aria-busy={busy} onClick={() => void signOut()}>{busy ? w.busy : w.yes}</button>
        <button type="button" className="button secondary" disabled={busy} onClick={() => setAsking(false)}>{w.no}</button>
      </div>
    </SiteDialog>}
  </>;
}
