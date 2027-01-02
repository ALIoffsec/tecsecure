import { redirect } from "next/navigation";
import { requireAdminPage } from "@/lib/auth";
import { AdminAi } from "@/components/admin-ai";
import { contentReport, type ContentPayload } from "@/lib/ai-content";
import { loadAiKnowledge } from "@/lib/ai-knowledge";
import { loadAiSettings, runsToday } from "@/lib/ai-server";
import { getAiCredentials } from "@/lib/integration-credentials";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";
export const metadata = { title: { absolute: "AI yordamchilar | Tecsecure" }, robots: { index: false, follow: false } };

/** The AI helpers: key, switches and limits, and the product texts waiting for approval. Founders and admins only. */
export default async function AdminAiPage() {
  const actor = await requireAdminPage();
  if (actor.role !== "FOUNDER" && actor.role !== "ADMIN") redirect("/admin");
  const [settings, credentials, chatToday, contentToday, lastRun, drafts, waiting, applied, report, knowledge] = await Promise.all([
    loadAiSettings(), getAiCredentials().catch(() => ({ apiKey: "" })), runsToday("CHAT"), runsToday("CONTENT"),
    prisma.aiRun.findFirst({ orderBy: { createdAt: "desc" }, select: { agent: true, status: true, model: true, error: true, createdAt: true } }),
    prisma.aiDraft.findMany({ where: { agent: "CONTENT", status: "PENDING" }, orderBy: { createdAt: "asc" }, take: 20, select: { id: true, targetId: true, payload: true } }),
    prisma.aiDraft.count({ where: { agent: "CONTENT", status: "PENDING" } }),
    prisma.aiDraft.count({ where: { agent: "CONTENT", status: "APPLIED" } }),
    contentReport(), loadAiKnowledge()
  ]);
  return <AdminAi settings={settings} knowledge={knowledge} hasKey={Boolean(credentials.apiKey)} today={{ chat: chatToday, content: contentToday }} lastRun={lastRun} report={report} waiting={waiting} applied={applied}
    drafts={drafts.map(draft => ({ id: draft.id, productId: draft.targetId, ...draft.payload as unknown as ContentPayload }))} />;
}
