import { prisma } from "@/lib/prisma";
import { requirePracticeUser } from "@/lib/practice-server";
import { ROLE_EXAM_RULES, ROLE_EXAMS_OPEN, getRoleCertification, requirementProgress } from "@/lib/role-certifications";
import { canStartRoleExam, roleExamDeadline } from "@/lib/role-exam-rules";

export const runtime = "nodejs";

const refusals = {
  closed: "Amaliy imtihon hali ochilmagan.",
  notReady: "Avval barcha talab qilingan modul va laboratoriyalarni tugating.",
  passed: "Bu sertifikat allaqachon olingan.",
  active: "Sizda tugallanmagan yoki baholanishini kutayotgan urinish bor.",
  used: "Urinishlar tugagan."
} as const;

/** Starts a practical exam: one at a time per learner and certificate, never past the attempts allowed. */
export async function POST(_request: Request, context: { params: Promise<{ slug: string }> }) {
  const auth = await requirePracticeUser();
  if ("error" in auth) return auth.error;
  const cert = getRoleCertification((await context.params).slug);
  if (!cert) return Response.json({ error: "Sertifikat topilmadi." }, { status: 404 });
  const userId = auth.user.id;
  const [modules, labs] = await Promise.all([
    prisma.learningModuleCompletion.findMany({ where: { userId, moduleSlug: { in: cert.requiredModules } }, select: { moduleSlug: true } }),
    prisma.learningLabCompletion.findMany({ where: { userId, labSlug: { in: cert.requiredLabs } }, select: { labSlug: true } })
  ]);
  const ready = requirementProgress(cert, new Set(modules.map(item => item.moduleSlug)), new Set(labs.map(item => item.labSlug))).ready;
  const result = await prisma.$transaction(async tx => {
    // Two clicks at once must not open two attempts.
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`role-exam:${userId}:${cert.slug}`}))`;
    const attempts = await tx.learningRoleExamAttempt.findMany({ where: { userId, certSlug: cert.slug }, select: { attempt: true, deadlineAt: true, submittedAt: true, decision: true } });
    const now = new Date();
    const check = canStartRoleExam({ open: ROLE_EXAMS_OPEN, ready, attempts, attemptsAllowed: ROLE_EXAM_RULES.attemptsPerVoucher, now });
    if (!check.ok) return check;
    const created = await tx.learningRoleExamAttempt.create({ data: { userId, certSlug: cert.slug, attempt: check.attempt, startedAt: now, deadlineAt: roleExamDeadline(now, cert.exam.days) }, select: { id: true, deadlineAt: true } });
    return { ok: true as const, attempt: created };
  });
  if (!result.ok) return Response.json({ error: refusals[result.reason] }, { status: result.reason === "closed" ? 403 : 409 });
  return Response.json({ attemptId: result.attempt.id, deadlineAt: result.attempt.deadlineAt.toISOString() }, { status: 201 });
}
