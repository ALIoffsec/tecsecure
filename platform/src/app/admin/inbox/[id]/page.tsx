import { notFound } from "next/navigation";
import { requireAdminPage } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { conversationScope, loadCrmPower } from "@/lib/crm-desk";
import { AdminInboxThread } from "@/components/admin-inbox";

export const dynamic = "force-dynamic";
export const metadata = { title: { absolute: "Suhbat | Tecsecure" }, robots: { index: false, follow: false } };

/** One conversation for staff; opening it marks the customer's messages as read by staff. */
export default async function AdminInboxThreadPage({ params }: { params: Promise<{ id: string }> }) {
  const actor = await requireAdminPage();
  const { id } = await params;
  const conversation = await prisma.portalConversation.findFirst({
    where: { id, ...conversationScope(await loadCrmPower(actor), actor.id) },
    select: {
      id: true, reference: true, category: true, subject: true, customerName: true, customerPhone: true, status: true, sourceType: true, sourceId: true, assigneeId: true,
      customer: { select: { email: true, phone: true } },
      messages: { orderBy: { createdAt: "asc" }, select: { id: true, sender: true, body: true, mediaId: true, createdAt: true } }
    }
  });
  if (!conversation) notFound();
  await prisma.portalConversation.update({ where: { id }, data: { staffReadAt: new Date() } });
  const draft = await prisma.aiDraft.findFirst({ where: { agent: "CHAT", targetId: id, status: "PENDING" }, orderBy: { createdAt: "desc" }, select: { id: true, payload: true } });
  const prepared = draft ? draft.payload as { reply?: unknown; handoff?: unknown; problem?: unknown } : null;
  return <AdminInboxThread conversation={conversation} suggestion={typeof prepared?.reply === "string" && prepared.reply ? { text: prepared.reply, check: Boolean(prepared.problem), handoff: prepared.handoff === true } : null} />;
}
