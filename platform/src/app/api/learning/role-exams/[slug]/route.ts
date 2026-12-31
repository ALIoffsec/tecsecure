import { prisma } from "@/lib/prisma";
import { readJson, requirePracticeUser } from "@/lib/practice-server";
import { requirementProgress, roleExamOpen, roleSoloPrice } from "@/lib/role-certifications";
import { loadRoleCertification } from "@/lib/role-certifications-server";
import { canStartRoleExam, roleExamCharge, roleExamDeadline } from "@/lib/role-exam-rules";

export const runtime = "nodejs";

const refusals = {
  closed: "Amaliy imtihon hali ochilmagan.",
  notReady: "Avval modul va laboratoriyalarni tugating yoki modulsiz bilet oling.",
  passed: "Bu sertifikat allaqachon olingan.",
  active: "Sizda tugallanmagan yoki baholanishini kutayotgan urinish bor.",
  used: "Urinishlar tugagan.",
  balance: "TEC balansingiz yetarli emas."
} as const;

/**
 * Starts a practical exam: one at a time per learner and certificate, never past the attempts allowed.
 * Without the required modules and labs the learner must ask for the dearer ticket (`solo`), so nobody
 * pays the higher price without having seen it.
 */
export async function POST(request: Request, context: { params: Promise<{ slug: string }> }) {
  const auth = await requirePracticeUser();
  if ("error" in auth) return auth.error;
  const cert = await loadRoleCertification((await context.params).slug);
  if (!cert) return Response.json({ error: "Sertifikat topilmadi." }, { status: 404 });
  const userId = auth.user.id;
  const body = await readJson(request) as { solo?: unknown } | null;
  const askedSolo = body?.solo === true;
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
    const check = canStartRoleExam({ open: roleExamOpen(cert), ready, solo: askedSolo, attempts, attemptsAllowed: cert.attempts, now });
    if (!check.ok) return check;
    // The fee is taken from TEC in the same transaction, only when the balance covers it.
    const solo = !ready && check.attempt === 1;
    const charge = roleExamCharge(check.attempt, solo ? roleSoloPrice(cert) : cert.priceTec);
    if (charge > 0) {
      const debit = await tx.user.updateMany({ where: { id: userId, rewardPoints: { gte: charge } }, data: { rewardPoints: { decrement: charge } } });
      if (debit.count !== 1) return { ok: false as const, reason: "balance" as const };
    }
    const created = await tx.learningRoleExamAttempt.create({ data: { userId, certSlug: cert.slug, attempt: check.attempt, startedAt: now, deadlineAt: roleExamDeadline(now, cert.exam.days) }, select: { id: true, deadlineAt: true } });
    await tx.auditLog.create({ data: { actorId: userId, action: "ROLE_EXAM_STARTED", entity: "LearningRoleExamAttempt", entityId: created.id, metadata: { certSlug: cert.slug, attempt: check.attempt, chargedTec: charge, solo } } });
    return { ok: true as const, attempt: created };
  });
  if (!result.ok) return Response.json({ error: refusals[result.reason] }, { status: result.reason === "closed" ? 403 : 409 });
  return Response.json({ attemptId: result.attempt.id, deadlineAt: result.attempt.deadlineAt.toISOString() }, { status: 201 });
}
