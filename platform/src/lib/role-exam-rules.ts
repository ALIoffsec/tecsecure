/**
 * Rules for the practical role-certificate exams: when one may start, when the report may be handed
 * in, and what a staff grade must contain. Pure, so they are tested alone; the routes only apply them.
 */
export type RoleAttemptState = { attempt: number; deadlineAt: Date; submittedAt: Date | null; decision: string | null };
export type RoleDecision = "PASSED" | "RESUBMIT";

export const REPORT_GRACE_MS = 10 * 60_000;
const DAY_MS = 24 * 60 * 60_000;

export function roleExamDeadline(startedAt: Date, days: number) {
  return new Date(startedAt.getTime() + days * DAY_MS);
}

/**
 * Whether a new attempt may start, or why not. Without the modules and labs (`ready`) it takes the dearer
 * ticket (`solo`); a later attempt belongs to the voucher already paid, so it asks for neither.
 */
export function canStartRoleExam({ open, ready, solo = false, attempts, attemptsAllowed, now }: { open: boolean; ready: boolean; solo?: boolean; attempts: RoleAttemptState[]; attemptsAllowed: number; now: Date }):
  { ok: true; attempt: number } | { ok: false; reason: "closed" | "notReady" | "passed" | "active" | "used" } {
  if (!open) return { ok: false, reason: "closed" };
  if (attempts.some(item => item.decision === "PASSED")) return { ok: false, reason: "passed" };
  // An attempt is still running, or its report waits for a grade.
  if (attempts.some(item => !item.decision && (item.submittedAt || item.deadlineAt > now))) return { ok: false, reason: "active" };
  if (attempts.length >= attemptsAllowed) return { ok: false, reason: "used" };
  if (!ready && !solo && attempts.length === 0) return { ok: false, reason: "notReady" };
  return { ok: true, attempt: attempts.length + 1 };
}

/** The report goes in once, before the deadline (with a short grace for a slow upload), and before any grade. */
export function canSubmitReport(attempt: RoleAttemptState, now: Date) {
  return !attempt.decision && !attempt.submittedAt && now.getTime() <= attempt.deadlineAt.getTime() + REPORT_GRACE_MS;
}

/** A grade is "passed" or "resubmit"; a resubmit needs a comment the learner can act on. Only a handed-in report is graded. */
export function checkReview(attempt: RoleAttemptState, decision: string, feedback: string): { ok: true; decision: RoleDecision; feedback: string } | { ok: false; error: string } {
  if (!attempt.submittedAt) return { ok: false, error: "Hisobot hali topshirilmagan." };
  if (attempt.decision) return { ok: false, error: "Bu urinish allaqachon baholangan." };
  if (decision !== "PASSED" && decision !== "RESUBMIT") return { ok: false, error: "Baho noto‘g‘ri." };
  const text = feedback.trim();
  if (decision === "RESUBMIT" && text.length < 10) return { ok: false, error: "Qayta topshirish uchun izoh yozing." };
  return { ok: true, decision, feedback: text.slice(0, 4000) };
}

/** The exam fee buys one voucher that covers every allowed attempt, so only the first attempt is charged. */
export function roleExamCharge(attempt: number, priceTec: number | null) {
  return attempt === 1 && priceTec ? priceTec : 0;
}
