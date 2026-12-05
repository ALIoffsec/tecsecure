"use client";

import { useState } from "react";
import { useSitePreferences } from "@/components/site-preferences";
import { ToastMessage } from "@/components/toast-provider";
import { formatNumber } from "@/lib/format";

type ReviewRecord = {
  id: string;
  kind: string;
  amountMinor: number;
  reference: string | null;
  details: string | null;
  proofMediaId: string | null;
  createdAt: Date;
  user: { name: string; email: string; walletBalanceMinor: number };
};

const reasonWords = { uz: "Rad etish sababi (mijozga yuboriladi)", ru: "Причина отказа (её увидит клиент)", en: "Reason for refusing (the customer sees it)" } as const;

export function WalletReviewManager({ transactions }: { transactions: ReviewRecord[] }) {
  const { locale, t } = useSitePreferences();
  const [rows, setRows] = useState(transactions);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");

  // A refusal first asks why, in a field under the row (the customer is told the reason).
  const [rejecting, setRejecting] = useState<string | null>(null);
  const [reasonText, setReasonText] = useState("");
  async function review(id: string, status: "APPROVED" | "REJECTED") {
    const reason = status === "REJECTED" ? reasonText.trim().slice(0, 300) : "";
    setBusy(id); setError("");
    try {
      const response = await fetch("/api/admin/wallet", {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, status, ...(reason ? { reason } : {}) })
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? t("requestFailed"));
      setRows(rows.filter((row) => row.id !== id));
      setRejecting(null); setReasonText("");
    } catch (issue) {
      setError(issue instanceof Error ? issue.message : t("requestFailed"));
    } finally {
      setBusy("");
    }
  }

  return <section className="panel-card">
    <ToastMessage message={error} variant="error" />
    {rows.length ? <div className="list">{rows.map((item) => <article className="list-row" key={item.id}>
      <div><strong>{item.user.name} · {item.user.email}</strong><p>{item.kind === "DEPOSIT" ? t("walletDeposit") : t("walletWithdrawal")} · {formatNumber(item.amountMinor / 100)} UZS</p><p className="small muted">{item.reference ?? item.details}</p>{item.proofMediaId && <a href={`/api/media/${item.proofMediaId}`} target="_blank" rel="noreferrer">{t("walletProof")}</a>}</div>
      <div className="hero-actions"><button className="button" disabled={busy === item.id} onClick={() => void review(item.id, "APPROVED")}>{t("walletApproved")}</button><button className="button danger" disabled={busy === item.id} onClick={() => rejecting === item.id ? void review(item.id, "REJECTED") : setRejecting(item.id)}>{t("walletRejected")}</button></div>
      {rejecting === item.id && <label className="field small"><span>{reasonWords[locale]}</span><input maxLength={300} value={reasonText} autoFocus onChange={event => setReasonText(event.target.value)} /></label>}
    </article>)}</div> : <p className="muted">{t("walletNoRequests")}</p>}
  </section>;
}
