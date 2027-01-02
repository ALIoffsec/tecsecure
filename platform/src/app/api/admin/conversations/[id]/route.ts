import { z } from "zod";
import { isResponse, requireOperationsApi } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { MESSAGE_MAX, STAFF_SENDER, afterMessage } from "@/lib/conversations";
import { escapeTelegramHtml, sendTelegramMessage } from "@/lib/telegram";
import { schedulePushFlush } from "@/lib/push-server";
import { mailReply } from "@/lib/reply-mail";
import { canAssign } from "@/lib/assignment";
import { conversationScope, loadCrmPower, markFirstResponse } from "@/lib/crm-desk";
import { canHandOver } from "@/lib/crm-rules";

export const runtime = "nodejs";

const bodySchema = z.union([
  // A reply: text, optionally with a picture uploaded with scope INBOX.
  z.object({ message: z.string().trim().min(1).max(MESSAGE_MAX), mediaId: z.string().min(1).max(40).nullable().optional() }),
  z.object({ status: z.enum(["OPEN", "CLOSED"]) }),
  // Who looks after the conversation (null = nobody); any staff member who can open the inbox.
  z.object({ assigneeId: z.string().min(1).max(64).nullable() })
]);

/** Staff answer a conversation from the inbox (the customer is told in the cabinet and on Telegram), or close and reopen it. */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const actor = await requireOperationsApi();
  if (isResponse(actor)) return actor;
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Xabar 1–3000 belgi bo‘lishi kerak." }, { status: 400 });
  const { id } = await params;
  const power = await loadCrmPower(actor);
  const conversation = await prisma.portalConversation.findFirst({ where: { id, ...conversationScope(power, actor.id) }, select: { id: true, assigneeId: true, sourceType: true, sourceId: true, reference: true, customerId: true, customer: { select: { telegramChatId: true, deletedAt: true } } } });
  if (!conversation) return Response.json({ error: "Suhbat topilmadi." }, { status: 404 });
  if ("assigneeId" in parsed.data) {
    if ((power.scope === "OWN" || power.scope === "JOBS") && !canHandOver(power, actor.id, conversation.assigneeId, parsed.data.assigneeId)) return Response.json({ error: "CRM rolingiz bu amalga ruxsat bermaydi." }, { status: 403 });
    const target = parsed.data.assigneeId ? await prisma.user.findUnique({ where: { id: parsed.data.assigneeId }, select: { id: true, role: true, active: true, deletedAt: true, permissions: true } }) : null;
    if (parsed.data.assigneeId && !target) return Response.json({ error: "Xodim topilmadi." }, { status: 404 });
    const person = target ? { ...target, permissions: Array.isArray(target.permissions) ? target.permissions.filter((item): item is string => typeof item === "string") : [] } : null;
    if (!canAssign({ ...actor, active: true }, person, "conversation")) return Response.json({ error: "Bu xodimga suhbatni biriktirib bo‘lmaydi." }, { status: 403 });
    await prisma.$transaction([
      prisma.portalConversation.update({ where: { id }, data: { assigneeId: person?.id ?? null } }),
      prisma.auditLog.create({ data: { actorId: actor.id, action: "CONVERSATION_ASSIGNED", entity: "PortalConversation", entityId: id, metadata: { assigneeId: person?.id ?? null } } })
    ]);
    return Response.json({ ok: true });
  }
  if ("status" in parsed.data) {
    await prisma.$transaction([
      prisma.portalConversation.update({ where: { id }, data: { status: parsed.data.status } }),
      prisma.auditLog.create({ data: { actorId: actor.id, action: `CONVERSATION_${parsed.data.status}`, entity: "PortalConversation", entityId: id } })
    ]);
    return Response.json({ ok: true });
  }
  const body = parsed.data.message;
  const mediaId = parsed.data.mediaId ?? null;
  if (mediaId && !(await prisma.mediaAsset.findFirst({ where: { id: mediaId, mimeType: { startsWith: "image/" } }, select: { id: true } }))) {
    return Response.json({ error: "Rasm topilmadi." }, { status: 400 });
  }
  await prisma.$transaction(async (tx) => {
    await tx.portalMessage.create({ data: { conversationId: id, sender: STAFF_SENDER, body, mediaId } });
    await tx.portalConversation.update({ where: { id }, data: afterMessage(STAFF_SENDER) });
    // Answered by a person: the helper's prepared reply has done its work.
    await tx.aiDraft.updateMany({ where: { agent: "CHAT", targetId: id, status: "PENDING" }, data: { status: "SENT", decidedById: actor.id, decidedAt: new Date() } });
    if (conversation.sourceType === "SERVICE_REQUEST") await markFirstResponse(tx, conversation.sourceId);
    if (conversation.customerId) {
      schedulePushFlush();
      await tx.notification.create({ data: { userId: conversation.customerId, channel: "IN_APP", event: "SUPPORT_MESSAGE_RECEIVED", status: "UNREAD", payload: { reference: conversation.reference } } });
    }
    await tx.auditLog.create({ data: { actorId: actor.id, action: "CONVERSATION_REPLIED", entity: "PortalConversation", entityId: id } });
  });
  if (conversation.customerId) mailReply(conversation.customerId, conversation.reference, body);
  const chatId = conversation.customer && !conversation.customer.deletedAt ? conversation.customer.telegramChatId : null;
  if (chatId) await sendTelegramMessage(chatId, `<b>Tecsecure javobi</b> · <code>${escapeTelegramHtml(conversation.reference)}</code>\n\n${escapeTelegramHtml(body)}`).catch(() => undefined);
  return Response.json({ ok: true });
}
