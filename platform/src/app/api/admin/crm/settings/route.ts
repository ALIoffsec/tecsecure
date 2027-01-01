import { prisma } from "@/lib/prisma";
import { CRM_SETTINGS_KEY, crmSettingsSchema } from "@/lib/crm-rules";
import { notAllowed, requireCrm } from "@/lib/crm-api";

export const runtime = "nodejs";

/** Saves how requests are handed out and by when they must be answered. Founders and admins only. */
export async function PUT(request: Request) {
  const crm = await requireCrm("crm-settings");
  if (crm instanceof Response) return crm;
  if (!crm.power.settings) return notAllowed();
  const parsed = crmSettingsSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Sozlamalarni tekshiring: ish vaqti va kunlari to‘g‘ri bo‘lsin." }, { status: 400 });
  const value = JSON.stringify(parsed.data);
  await prisma.$transaction([
    prisma.siteSetting.upsert({ where: { key: CRM_SETTINGS_KEY }, create: { key: CRM_SETTINGS_KEY, value }, update: { value } }),
    prisma.auditLog.create({ data: { actorId: crm.actor.id, action: "CRM_SETTINGS_CHANGED", entity: "SiteSetting", entityId: CRM_SETTINGS_KEY, metadata: parsed.data } })
  ]);
  return Response.json({ ok: true });
}
