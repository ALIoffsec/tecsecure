import { requireAdminPage } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { unreadForStaff } from "@/lib/conversations";
import { conversationScope, loadCrmPower } from "@/lib/crm-desk";
import { AdminInboxList } from "@/components/admin-inbox";

export const dynamic = "force-dynamic";
export const metadata = { title: { absolute: "Xabarlar qutisi | Tecsecure" }, robots: { index: false, follow: false } };

/** Every customer conversation, newest first: open ones by default, unread ones marked. */
export default async function AdminInboxPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const actor = await requireAdminPage();
  const { status } = await searchParams;
  const filter = status === "CLOSED" ? "CLOSED" : status === "ALL" ? "ALL" : status === "MINE" ? "MINE" : "OPEN";
  const rows = await prisma.portalConversation.findMany({
    // "Mine": open conversations this staff member looks after.
    // A CRM role that keeps a person to their own customers holds here as well.
    where: { AND: [conversationScope(await loadCrmPower(actor), actor.id), filter === "ALL" ? {} : filter === "MINE" ? { status: "OPEN", assigneeId: actor.id } : { status: filter }] },
    orderBy: { lastMessageAt: "desc" },
    take: 200,
    select: {
      id: true, reference: true, category: true, subject: true, customerName: true, status: true, lastMessageAt: true, staffReadAt: true, assignee: { select: { name: true } },
      messages: { orderBy: { createdAt: "desc" }, take: 20, select: { sender: true, body: true, createdAt: true } }
    }
  });
  // Open conversations where the AI helper asked for a person.
  const waiting = new Set((await prisma.aiDraft.findMany({ where: { agent: "CHAT", status: "PENDING", targetId: { in: rows.filter(row => row.status === "OPEN").map(row => row.id) }, payload: { path: ["handoff"], equals: true } }, select: { targetId: true } })).map(draft => draft.targetId));
  const conversations = rows.map(row => ({
    id: row.id, reference: row.reference, category: row.category, subject: row.subject, customerName: row.customerName, status: row.status,
    lastMessageAt: row.lastMessageAt, unread: unreadForStaff(row.messages, row.staffReadAt), preview: row.messages[0]?.body.slice(0, 140) ?? "", assignee: row.assignee?.name ?? null, needsPerson: waiting.has(row.id)
  }));
  // Those waiting for a person first, then unread ones, then the newest.
  conversations.sort((a, b) => Number(b.needsPerson) - Number(a.needsPerson) || Number(b.unread > 0) - Number(a.unread > 0));
  return <AdminInboxList conversations={conversations} filter={filter} canEditTemplates={actor.role === "ADMIN" || actor.role === "FOUNDER"} />;
}
