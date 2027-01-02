import { z } from "zod";
import { isResponse, requireAdminApi } from "@/lib/auth";
import { AI_KNOWLEDGE_KEY, AI_KNOWLEDGE_MAX, aiSettingsSchema } from "@/lib/ai-rules";
import { AI_SETTINGS_KEY } from "@/lib/ai-server";
import { getAiCredentials, saveIntegrationCredentials } from "@/lib/integration-credentials";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

const bodySchema = z.object({
  settings: aiSettingsSchema.optional(),
  /** Written once and never sent back to the browser. */
  apiKey: z.string().trim().min(20).max(512).regex(/^\S+$/).optional(),
  clearKey: z.literal(true).optional(),
  knowledge: z.string().trim().max(AI_KNOWLEDGE_MAX).optional()
}).strict();

export async function PATCH(request: Request) {
  const actor = await requireAdminApi();
  if (isResponse(actor)) return actor;
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "AI sozlamalari noto‘g‘ri." }, { status: 400 });
  const { settings, apiKey, clearKey, knowledge } = parsed.data;
  try {
    if (apiKey || clearKey) await saveIntegrationCredentials({ ai: { apiKey: apiKey ?? "" } }, actor.id);
    if (settings) {
      if ((settings.chat !== "OFF" || settings.content) && !(await getAiCredentials()).apiKey) return Response.json({ error: "Avval AI kalitini kiriting." }, { status: 400 });
      const value = JSON.stringify(settings);
      await prisma.$transaction([
        prisma.siteSetting.upsert({ where: { key: AI_SETTINGS_KEY }, create: { key: AI_SETTINGS_KEY, value }, update: { value } }),
        prisma.auditLog.create({ data: { actorId: actor.id, action: "AI_SETTINGS_UPDATED", entity: "SiteSetting", entityId: AI_SETTINGS_KEY, metadata: settings } })
      ]);
    }
    if (knowledge !== undefined) await prisma.$transaction([
      prisma.siteSetting.upsert({ where: { key: AI_KNOWLEDGE_KEY }, create: { key: AI_KNOWLEDGE_KEY, value: knowledge }, update: { value: knowledge } }),
      prisma.auditLog.create({ data: { actorId: actor.id, action: "AI_KNOWLEDGE_UPDATED", entity: "SiteSetting", entityId: AI_KNOWLEDGE_KEY, metadata: { length: knowledge.length } } })
    ]);
    return Response.json({ ok: true });
  } catch (error) {
    console.error("AI settings update failed", error instanceof Error ? error.name : "UnknownError");
    return Response.json({ error: "AI sozlamalarini saqlab bo‘lmadi." }, { status: 500 });
  }
}
