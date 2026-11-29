"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { formatDateTime } from "@/lib/format";

export type RoleExamRow = { id: string; learner: string; cert: string; attempt: number; submittedAt: string; deadlineAt: string; reportMediaId: string | null };

function Grade({ row }: { row: RoleExamRow }) {
  const router = useRouter();
  const [feedback, setFeedback] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function send(decision: "PASSED" | "RESUBMIT") {
    setBusy(true);
    setMessage("");
    const response = await fetch(`/api/admin/role-exams/${row.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ decision, feedback }) }).catch(() => null);
    const data = await response?.json().catch(() => null);
    setBusy(false);
    if (!response?.ok) { setMessage(data?.error ?? "Saqlab bo‘lmadi."); return; }
    router.refresh();
  }
  return <div className="form">
    <label className="field"><span>Izoh (qayta topshirishda majburiy)</span><textarea value={feedback} maxLength={4000} onChange={event => setFeedback(event.target.value)} /></label>
    {message && <p className="notice error" role="alert">{message}</p>}
    <div className="journey-actions">
      <button type="button" className="button" disabled={busy} onClick={() => void send("PASSED")}>O‘tdi — sertifikat berish</button>
      <button type="button" className="button secondary" disabled={busy} onClick={() => void send("RESUBMIT")}>Qayta topshirish</button>
    </div>
  </div>;
}

/** Practical exam reports waiting for a grade, oldest first. */
export function AdminRoleExams({ rows }: { rows: RoleExamRow[] }) {
  return <div className="container page-shell">
    <h1 className="page-title">Amaliy imtihon hisobotlari</h1>
    {rows.length === 0 ? <p className="muted">Baholanishini kutayotgan hisobot yo‘q.</p> : <ul className="list">{rows.map(row => <li className="list-row panel-card" key={row.id}>
      <div>
        <strong>{row.cert} · {row.learner}</strong>
        <p className="small muted">{row.attempt}-urinish · topshirildi {formatDateTime(row.submittedAt)} · muddat {formatDateTime(row.deadlineAt)}</p>
        {row.reportMediaId && <a className="text-link" href={`/api/media/${row.reportMediaId}`} target="_blank" rel="noopener">Hisobotni ochish (PDF)</a>}
      </div>
      <Grade row={row} />
    </li>)}</ul>}
  </div>;
}
