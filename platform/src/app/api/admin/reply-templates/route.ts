import { isResponse, requireAdminApi, requireOperationsApi } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { REPLY_TEMPLATES_KEY, parseReplyTemplates, replyTemplatesSchema } from "@/lib/reply-templates";

export const runtime = "nodejs";

/** The quick replies, for every staff member who works the inbox. */
export async function GET() {
  const actor = await requireOperationsApi();
  if (isResponse(actor)) return actor;
  const record = await prisma.siteSetting.findUnique({ where: { key: REPLY_TEMPLATES_KEY }, select: { value: true } });
  return Response.json({ templates: parseReplyTemplates(record?.value) }, { headers: { "Cache-Control": "no-store" } });
}

/** Founders and admins set the list. */
export async function PUT(request: Request) {
  const actor = await requireAdminApi();
  if (isResponse(actor)) return actor;
  const parsed = replyTemplatesSchema.safeParse((await request.json().catch(() => null))?.templates);
  if (!parsed.success) return Response.json({ error: "Shablonlar noto‘g‘ri: nomi 60, matni 1000 belgigacha, ko‘pi bilan 30 ta." }, { status: 400 });
  const value = JSON.stringify(parsed.data);
  await prisma.$transaction([
    prisma.siteSetting.upsert({ where: { key: REPLY_TEMPLATES_KEY }, create: { key: REPLY_TEMPLATES_KEY, value }, update: { value } }),
    prisma.auditLog.create({ data: { actorId: actor.id, action: "REPLY_TEMPLATES_UPDATED", entity: "SiteSetting", metadata: { count: parsed.data.length } } })
  ]);
  return Response.json({ templates: parsed.data });
}
