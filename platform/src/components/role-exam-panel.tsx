"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useSitePreferences } from "./site-preferences";
import { formatDateTime } from "@/lib/format";
import { ExamStart, ExamTicketChoice } from "./exam-ticket";
import type { Locale3 } from "@/lib/role-certifications";

const words = {
  uz: {
    back: "Sertifikat sahifasi", closed: "Amaliy imtihon hali ochilmagan.",
    start: "Imtihonni boshlash", starting: "Boshlanmoqda…", price: (p: number, a: number) => `Narx: ${p} TEC (${a} urinish uchun bitta vaucher). Balansingiz: `, free: "Bu urinish uchun to‘lov olinmaydi.",
    warn: (d: number) => `Boshlaganingizdan keyin ${d} kun ichida hisobotni topshirishingiz kerak.`,
    running: (n: number) => `${n}-urinish davom etmoqda`, deadline: "Muddat", report: "Hisobot (PDF)", hand: "Hisobotni topshirish", handing: "Yuklanmoqda…",
    waiting: "Hisobot topshirildi — xodim baholamoqda.", passed: "Tabriklaymiz! Imtihondan o‘tdingiz.", openCert: "Sertifikatni ochish",
    resubmit: "Qayta topshirish kerak. Xodim izohi:", again: "Ikkinchi urinishni boshlash", expired: "Muddat tugadi, hisobot topshirilmadi.", used: "Urinishlar tugagan.",
    history: "Urinishlar", failed: "Amalni bajarib bo‘lmadi.", decisions: { PASSED: "O‘tdi", RESUBMIT: "Qayta topshirish" } as Record<string, string>
  },
  ru: {
    back: "Страница сертификата", closed: "Практический экзамен ещё не открыт.",
    start: "Начать экзамен", starting: "Запускаем…", price: (p: number, a: number) => `Цена: ${p} TEC (один ваучер на попытки: ${a}). Ваш баланс: `, free: "За эту попытку оплата не берётся.",
    warn: (d: number) => `После начала у вас будет ${d} дн., чтобы сдать отчёт.`,
    running: (n: number) => `Идёт попытка ${n}`, deadline: "Срок", report: "Отчёт (PDF)", hand: "Сдать отчёт", handing: "Загружаем…",
    waiting: "Отчёт сдан — сотрудник проверяет.", passed: "Поздравляем! Экзамен сдан.", openCert: "Открыть сертификат",
    resubmit: "Нужна пересдача. Комментарий сотрудника:", again: "Начать вторую попытку", expired: "Срок истёк, отчёт не сдан.", used: "Попытки закончились.",
    history: "Попытки", failed: "Не удалось выполнить.", decisions: { PASSED: "Сдано", RESUBMIT: "Пересдача" } as Record<string, string>
  },
  en: {
    back: "Certificate page", closed: "The practical exam is not open yet.",
    start: "Start the exam", starting: "Starting…", price: (p: number, a: number) => `Price: ${p} TEC (one voucher for ${a} attempts). Your balance: `, free: "This attempt is not charged.",
    warn: (d: number) => `Once you start, you have ${d} days to hand in the report.`,
    running: (n: number) => `Attempt ${n} in progress`, deadline: "Deadline", report: "Report (PDF)", hand: "Hand in the report", handing: "Uploading…",
    waiting: "Report handed in — staff are grading it.", passed: "Congratulations! You passed the exam.", openCert: "Open the certificate",
    resubmit: "A resubmission is needed. Staff comments:", again: "Start the second attempt", expired: "The deadline passed without a report.", used: "No attempts left.",
    history: "Attempts", failed: "Could not do that.", decisions: { PASSED: "Passed", RESUBMIT: "Resubmit" } as Record<string, string>
  }
} as const;

type Attempt = { id: string; attempt: number; startedAt: string; deadlineAt: string; submittedAt: string | null; decision: string | null; feedback: string | null };
type Cert = { slug: string; acronym: string; title: Locale3; days: number; deliverable: Locale3; attempts: number; priceTec: number | null; soloPriceTec: number | null; open: boolean };

/**
 * One learner's practical exam: start (TEC is taken for the first attempt), hand in one PDF report before
 * the deadline, then wait for the grade. A "resubmit" grade shows the comments and frees the next attempt.
 */
export function RoleExamPanel({ cert, ready, studyHref, tec, attempts, certificateCode }: { cert: Cert; ready: boolean; studyHref: string; tec: number; attempts: Attempt[]; certificateCode: string | null }) {
  const { locale } = useSitePreferences();
  const w = words[locale];
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const now = Date.now();
  const last = attempts[attempts.length - 1];
  const running = last && !last.decision && !last.submittedAt && new Date(last.deadlineAt).getTime() > now ? last : null;
  const waiting = last && !last.decision && last.submittedAt ? last : null;
  const passed = attempts.some(item => item.decision === "PASSED") || Boolean(certificateCode);
  const canStart = cert.open && !passed && !running && !waiting && attempts.length < cert.attempts;

  const page = `/learning/certifications/${cert.slug}/exam`;

  async function start(solo = false) {
    setBusy(true); setError("");
    const response = await fetch(`/api/learning/role-exams/${cert.slug}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ solo }) }).catch(() => null);
    const data = await response?.json().catch(() => null);
    setBusy(false);
    if (!response?.ok) {
      // The balance may have changed in another tab: the fresh page shows the way to buy TEC.
      if (response?.status === 409) router.refresh();
      setError(data?.error ?? w.failed);
      return;
    }
    router.refresh();
  }

  async function hand(attemptId: string) {
    if (!file) return;
    setBusy(true); setError("");
    const form = new FormData();
    form.set("scope", "EXAM_REPORT");
    form.set("file", file);
    const upload = await fetch("/api/media", { method: "POST", body: form }).catch(() => null);
    const uploaded = await upload?.json().catch(() => null);
    if (!upload?.ok || !uploaded?.asset?.id) { setBusy(false); setError(uploaded?.error ?? w.failed); return; }
    const response = await fetch(`/api/learning/role-exams/attempts/${attemptId}/report`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ mediaId: uploaded.asset.id }) }).catch(() => null);
    const data = await response?.json().catch(() => null);
    setBusy(false);
    if (!response?.ok) { setError(data?.error ?? w.failed); return; }
    setFile(null);
    router.refresh();
  }

  return <section className="role-exam" aria-labelledby="role-exam-title">
    <p><Link className="text-link" href={`/learning/certifications/${cert.slug}`}>← {w.back}</Link></p>
    <h1 className="page-title" id="role-exam-title">{cert.acronym} · {cert.title[locale]}</h1>

    {passed && <div className="notice success"><strong>{w.passed}</strong>{certificateCode && <> <Link className="text-link" href={`/verify/${certificateCode}`}>{w.openCert}</Link></>}</div>}

    {running && <div className="panel-card role-exam-card">
      <h2>{w.running(running.attempt)}</h2>
      <p>{w.deadline}: <strong>{formatDateTime(running.deadlineAt)}</strong></p>
      <p className="muted">{cert.deliverable[locale]}</p>
      <label className="field"><span>{w.report}</span><input type="file" accept="application/pdf" onChange={event => setFile(event.target.files?.[0] ?? null)} /></label>
      <button type="button" className="button" disabled={busy || !file} onClick={() => void hand(running.id)}>{busy ? w.handing : w.hand}</button>
    </div>}

    {waiting && <p className="notice">{w.waiting}</p>}

    {!passed && !running && !waiting && <div className="panel-card role-exam-card">
      {!cert.open && <p>{w.closed}</p>}
      {last?.decision === "RESUBMIT" && <div className="notice"><p>{w.resubmit}</p><p>{last.feedback}</p></div>}
      {last && !last.decision && !last.submittedAt && <p className="notice error">{w.expired}</p>}
      {cert.open && attempts.length >= cert.attempts && <p>{w.used}</p>}
      {canStart && <>
        {ready && cert.priceTec !== null && attempts.length === 0 && <p>{w.price(cert.priceTec, cert.attempts)}<strong>{tec} TEC</strong></p>}
        {attempts.length > 0 && <p className="muted">{w.free}</p>}
        <p className="muted">{w.warn(cert.days)}</p>
        {attempts.length > 0
          ? <button type="button" className="button" disabled={busy} onClick={() => void start()}>{busy ? w.starting : w.again}</button>
          : ready
            ? <ExamStart price={cert.priceTec ?? 0} tec={tec} next={page} busy={busy} onStart={() => void start()} />
            : <ExamTicketChoice price={cert.priceTec ?? 0} soloPrice={cert.soloPriceTec ?? 0} tec={tec} studyHref={studyHref} next={page} busy={busy} onStart={() => void start(true)} />}
      </>}
    </div>}

    {error && <p className="notice error" role="alert">{error}</p>}

    {attempts.length > 0 && <section className="cab-settings-section" aria-labelledby="role-exam-history">
      <h2 id="role-exam-history">{w.history}</h2>
      <ul className="cab-group">{attempts.map(item => <li key={item.id}><div className="cab-group-row is-static">
        <span className="cab-setting-text"><strong>#{item.attempt} · {formatDateTime(item.startedAt)}</strong><small>{item.decision ? w.decisions[item.decision] ?? item.decision : (item.submittedAt ? w.waiting : `${w.deadline}: ${formatDateTime(item.deadlineAt)}`)}</small></span>
      </div></li>)}</ul>
    </section>}
  </section>;
}
