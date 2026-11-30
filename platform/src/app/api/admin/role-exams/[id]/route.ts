import { randomBytes } from "node:crypto";
import { z } from "zod";
import { isResponse, requireModuleApi } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { readJson } from "@/lib/practice-server";
import { checkReview } from "@/lib/role-exam-rules";
import { loadRoleCertification } from "@/lib/role-certifications-server";
import { schedulePushFlush } from "@/lib/push-server";

export const runtime = "nodejs";

const schema = z.object({ decision: z.string().max(20), feedback: z.string().max(4000).default("") });

function certificateCode() {
  const raw = randomBytes(6).toString("hex").toUpperCase();
  return `TEC-${raw.slice(0, 6)}-${raw.slice(6)}`;
}

/**
 * Staff grade a handed-in exam report: "passed" issues the certificate, "resubmit" sends the comments
 * back. A grade is written once (a conditional update), and both outcomes are audited.
 */
export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const staff = await requireModuleApi("CONTENT");
  if (isResponse(staff)) return staff;
  const parsed = schema.safeParse(await readJson(request));
  if (!parsed.success) return Response.json({ error: "Bahoni tekshiring." }, { status: 400 });
  const id = (await context.params).id;
  const attempt = await prisma.learningRoleExamAttempt.findUnique({ where: { id }, select: { userId: true, certSlug: true, attempt: true, deadlineAt: true, submittedAt: true, decision: true, user: { select: { name: true } } } });
  if (!attempt) return Response.json({ error: "Urinish topilmadi." }, { status: 404 });
  const check = checkReview(attempt, parsed.data.decision, parsed.data.feedback);
  if (!check.ok) return Response.json({ error: check.error }, { status: 409 });
  const cert = await loadRoleCertification(attempt.certSlug);
  const result = await prisma.$transaction(async tx => {
    const graded = await tx.learningRoleExamAttempt.updateMany({
      where: { id, decision: null, submittedAt: { not: null } },
      data: { decision: check.decision, feedback: check.feedback || null, reviewerId: staff.id, reviewedAt: new Date() }
    });
    if (graded.count !== 1) return null;
    let code: string | null = null;
    if (check.decision === "PASSED") {
      const existing = await tx.learningCertificate.findUnique({ where: { userId_examSlug: { userId: attempt.userId, examSlug: attempt.certSlug } }, select: { code: true } });
      code = existing?.code ?? (await tx.learningCertificate.create({
        data: { code: certificateCode(), userId: attempt.userId, examSlug: attempt.certSlug, scorePercent: 100, holderName: attempt.user.name.trim().slice(0, 120) || null, titleSnapshot: cert?.title.en ?? null, acronymSnapshot: cert?.acronym ?? null },
        select: { code: true }
      })).code;
    }
    // The learner hears the result in the bell (and their exam page shows it with the comments).
    schedulePushFlush();
    await tx.notification.create({ data: { userId: attempt.userId, channel: "IN_APP", event: check.decision === "PASSED" ? "ROLE_EXAM_PASSED" : "ROLE_EXAM_RESUBMIT", status: "UNREAD", payload: { certSlug: attempt.certSlug, code } } });
    await tx.auditLog.create({ data: { actorId: staff.id, action: check.decision === "PASSED" ? "ROLE_EXAM_PASSED" : "ROLE_EXAM_RESUBMIT", entity: "LearningRoleExamAttempt", entityId: id, metadata: { certSlug: attempt.certSlug, attempt: attempt.attempt, code } } });
    return { code };
  });
  if (!result) return Response.json({ error: "Bu urinish allaqachon baholangan." }, { status: 409 });
  return Response.json({ ok: true, certificateCode: result.code });
}
