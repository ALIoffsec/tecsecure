import { Prisma } from "@prisma/client";
import { getCurrentUser, requireModuleApi } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { canTransitionRequest } from "@/lib/request-status";
import { escapeTelegramHtml, notifyTelegramAdmins, notifyTelegramUser } from "@/lib/telegram";
import { z } from "zod";
import { statusText } from "@/lib/status-labels";
import { releasePromo } from "@/lib/promo";
import { schedulePushFlush } from "@/lib/push-server";
import { LOST_REASONS, canSeeRequest, lossCheck } from "@/lib/crm-rules";
import { closeTasks, loadCrmPower } from "@/lib/crm-desk";
import { INTERNAL_REQUEST_FIELDS } from "@/lib/crm";

export const runtime = "nodejs";

const transitionSchema = z.object({
  status: z.enum([
    "UNDER_REVIEW", "CONTACTED", "INSPECTION_REQUIRED", "QUOTATION_SENT",
    "APPROVED", "IN_PROGRESS", "COMPLETED", "REJECTED", "CANCELLED"
  ]),
  note: z.string().trim().max(1000).optional(),
  /** Why it was lost: staff must say when they reject or cancel (the customer never sees it). */
  lostReason: z.enum(LOST_REASONS).optional()
});
type Context = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, context: Context) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "Kirish talab qilinadi." }, { status: 401 });
  if (user.role !== "CUSTOMER") {
    const authorized = await requireModuleApi("REQUESTS");
    if (authorized instanceof Response) return authorized;
  }
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "So‘rov JSON formatida bo‘lishi kerak." }, { status: 400 });
  }
  const parsed = transitionSchema.safeParse(body);
  if (!parsed.success) return Response.json({ error: "Status noto‘g‘ri." }, { status: 400 });
  const { id } = await context.params;
  const admin = user.role !== "CUSTOMER";
  const power = admin ? await loadCrmPower(user) : null;
  const loss = lossCheck(parsed.data.status, parsed.data.lostReason);
  if (admin && !loss.ok) return Response.json({ error: "Ariza nega yo‘qotilganini tanlang.", code: "LOST_REASON" }, { status: 400 });

  try {
    const result = await prisma.$transaction(async (tx) => {
      const record = await tx.serviceRequest.findUnique({ where: { id } });
      if (!record) return { error: "Ariza topilmadi.", status: 404 as const };
      if (!admin && record.customerId !== user.id) return { error: "Bu arizaga ruxsat yo‘q.", status: 403 as const };
      if (power && !canSeeRequest(power, user.id, record)) return { error: "Ariza topilmadi.", status: 404 as const };
      // A free request is taken first, then worked on: otherwise nobody answers for it.
      if (power && (!power.statuses.includes(parsed.data.status) || (power.scope === "OWN" && record.assigneeId === null))) return { error: power.statuses.includes(parsed.data.status) ? "Avval arizani o‘zingizga oling." : "CRM rolingiz bu amalga ruxsat bermaydi.", status: 403 as const };
      if (!canTransitionRequest(record.status, parsed.data.status, !admin)) {
        if (!admin && parsed.data.status !== "CANCELLED") {
          return { error: "Mijoz faqat o‘z arizasini bekor qilishi mumkin.", status: 403 as const };
        }
        return { error: "Bu holatga o‘tib bo‘lmaydi.", status: 409 as const };
      }
      if (parsed.data.status === "CANCELLED") {
        // A cancelled request leaves no quote open to accept later; with an invoice made, staff handle it.
        const project = await tx.project.findUnique({ where: { requestId: id }, select: { id: true } });
        if (project) {
          await tx.$queryRaw`SELECT id FROM "Project" WHERE id = ${project.id} FOR UPDATE`;
          const invoices = await tx.invoice.count({ where: { quotation: { projectId: project.id }, status: { not: "VOID" } } });
          if (invoices > 0) return { error: "Bu loyihada hisob allaqachon yaratilgan. Arizani bekor qilish uchun bizga yozing.", status: 409 as const };
          await tx.quotation.updateMany({ where: { projectId: project.id, status: { in: ["ISSUED", "DRAFT"] } }, data: { status: "CANCELLED" } });
        }
      }
      const now = new Date();
      // Two staff members, or a customer and staff, at once: only the first move from this status counts.
      const claim = await tx.serviceRequest.updateMany({ where: { id, status: record.status }, data: {
        status: parsed.data.status, stageChangedAt: now, lostReason: admin && loss.ok ? loss.reason : null,
        ...(admin && !record.firstResponseAt ? { firstResponseAt: now } : {})
      } });
      if (claim.count === 0) return { error: "Ariza holati allaqachon o‘zgargan. Sahifani yangilang.", status: 409 as const };
      await tx.requestStatusHistory.create({ data: { requestId: id, fromStatus: record.status, toStatus: parsed.data.status, actorId: user.id, note: parsed.data.note } });
      // A cancelled or rejected request from the services cart cancels its unpaid order and gives the promo code back.
      if (parsed.data.status === "CANCELLED" || parsed.data.status === "REJECTED") {
        const unpaid = await tx.serviceOrder.updateMany({ where: { requestId: id, paymentStatus: "UNPAID" }, data: { paymentStatus: "CANCELLED", cancelledAt: new Date() } });
        if (unpaid.count > 0) await releasePromo(tx, record.reference);
      }
      if (["COMPLETED", "REJECTED", "CANCELLED"].includes(parsed.data.status)) await closeTasks(tx, id, now);
      const updated = await tx.serviceRequest.findUniqueOrThrow({ where: { id }, omit: INTERNAL_REQUEST_FIELDS });
      await tx.auditLog.create({
        data: {
          actorId: user.id,
          action: "REQUEST_STATUS_CHANGED",
          entity: "ServiceRequest",
          entityId: id,
          metadata: { from: record.status, to: parsed.data.status, ...(admin && loss.ok && loss.reason ? { lostReason: loss.reason } : {}) }
        }
      });
      if (record.customerId) {
        schedulePushFlush();
        await tx.notification.create({
          data: {
            userId: record.customerId,
            channel: "IN_APP",
            event: "SERVICE_REQUEST_STATUS_CHANGED",
            status: "UNREAD",
            payload: { reference: record.reference, status: parsed.data.status }
          }
        });
      }
      return { request: updated };
    });
    if ("error" in result) return Response.json({ error: result.error }, { status: result.status });
    if (!admin) {
      // The customer cancelled: staff learn it at once instead of finding it in the list.
      await notifyTelegramAdmins(`<b>↩️ Mijoz arizani bekor qildi</b>
Raqam: <code>${escapeTelegramHtml(result.request.reference)}</code>`, result.request.reference);
    }
    if (admin && result.request.customerId) {
      await notifyTelegramUser(
        result.request.customerId,
        `<b>Tecsecure: murojaat holati yangilandi</b>\nRaqam: <code>${escapeTelegramHtml(result.request.reference)}</code>\nYangi holat: ${escapeTelegramHtml(statusText("request", parsed.data.status))}`
      );
    }
    return Response.json({ request: result.request });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError) console.error("Request update database error", error);
    else console.error("Request update failed", error);
    return Response.json({ error: "Ariza holatini yangilab bo‘lmadi." }, { status: 500 });
  }
}
