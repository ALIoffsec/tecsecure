import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { readJson, requirePracticeUser } from "@/lib/practice-server";
import { REPORT_GRACE_MS } from "@/lib/role-exam-rules";
import { notifyStaffEvent } from "@/lib/telegram";

export const runtime = "nodejs";

const schema = z.object({ mediaId: z.string().min(10).max(60) });

/** Hands in the exam report: the learner's own private PDF, once, before the deadline. */
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requirePracticeUser();
  if ("error" in auth) return auth.error;
  const parsed = schema.safeParse(await readJson(request));
  if (!parsed.success) return Response.json({ error: "Hisobot faylini tanlang." }, { status: 400 });
  const userId = auth.user.id;
  const media = await prisma.mediaAsset.findUnique({ where: { id: parsed.data.mediaId }, select: { ownerId: true, private: true, mimeType: true } });
  if (!media || media.ownerId !== userId || !media.private || media.mimeType !== "application/pdf") {
    return Response.json({ error: "Hisobot PDF bo‘lishi va sizning shaxsiy faylingiz bo‘lishi kerak." }, { status: 400 });
  }
  const now = new Date();
  // One conditional write: only this learner's attempt, not yet handed in or graded, still in time.
  const updated = await prisma.learningRoleExamAttempt.updateMany({
    where: { id: (await context.params).id, userId, submittedAt: null, decision: null, deadlineAt: { gte: new Date(now.getTime() - REPORT_GRACE_MS) } },
    data: { reportMediaId: parsed.data.mediaId, submittedAt: now }
  });
  if (updated.count !== 1) return Response.json({ error: "Bu urinishga hisobot topshirib bo‘lmaydi." }, { status: 409 });
  // Staff who grade it hear about it, with a button straight to the exam reports.
  await notifyStaffEvent("<b>📝 Amaliy imtihon hisoboti keldi</b>\nBaholash uchun Mini App’da oching.", "exam");
  return Response.json({ ok: true });
}
