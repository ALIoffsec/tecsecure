import { isResponse, requireModuleApi } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { loadPromoSettings } from "@/lib/promo";
import { PROMO_SETTING_KEY, validatePromoSettings } from "@/lib/promo-rules";

export const runtime = "nodejs";

export async function GET() {
  const actor = await requireModuleApi("COMPANY");
  if (isResponse(actor)) return actor;
  const [settings, used, totals] = await Promise.all([
    loadPromoSettings(),
    prisma.promoRedemption.count({ where: { releasedAt: null } }),
    prisma.promoRedemption.aggregate({ where: { releasedAt: null }, _sum: { amountMinor: true } })
  ]);
  return Response.json({ settings, used, spentMinor: totals._sum.amountMinor ?? 0 }, { headers: { "Cache-Control": "no-store" } });
}

export async function PUT(request: Request) {
  const actor = await requireModuleApi("COMPANY");
  if (isResponse(actor)) return actor;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "So‘rov JSON formatida bo‘lishi kerak." }, { status: 400 });
  }
  const parsed = validatePromoSettings(body);
  if (!parsed.ok) return Response.json({ error: parsed.error }, { status: 400 });
  const value = JSON.stringify(parsed.value);
  await prisma.$transaction(async (tx) => {
    await tx.siteSetting.upsert({ where: { key: PROMO_SETTING_KEY }, create: { key: PROMO_SETTING_KEY, value }, update: { value } });
    await tx.auditLog.create({ data: { actorId: actor.id, action: "PROMO_SETTINGS_UPDATED", entity: "SiteSetting", entityId: PROMO_SETTING_KEY, metadata: parsed.value } });
  });
  return Response.json({ settings: parsed.value });
}
