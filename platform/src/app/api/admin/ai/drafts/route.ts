import { z } from "zod";
import { isResponse, requireAdminApi } from "@/lib/auth";
import { applyContent } from "@/lib/ai-content";
import { contentTextsSchema } from "@/lib/ai-rules";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

const id = z.string().regex(/^[A-Za-z0-9_-]{1,40}$/);
const bodySchema = z.union([
  z.object({ action: z.literal("apply"), id, texts: contentTextsSchema }).strict(),
  z.object({ action: z.literal("applyMany"), ids: z.array(id).min(1).max(50) }).strict(),
  z.object({ action: z.literal("reject"), id }).strict()
]);

/** Staff approve (with their corrections) or refuse the product texts the content helper prepared. */
export async function POST(request: Request) {
  const actor = await requireAdminApi();
  if (isResponse(actor)) return actor;
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Matnlar juda qisqa yoki juda uzun." }, { status: 400 });
  const body = parsed.data;
  try {
    if (body.action === "reject") {
      const done = await prisma.aiDraft.updateMany({ where: { id: body.id, agent: "CONTENT", status: "PENDING" }, data: { status: "REJECTED", decidedById: actor.id, decidedAt: new Date() } });
      return done.count ? Response.json({ ok: true }) : Response.json({ error: "Bu taklif endi mavjud emas." }, { status: 409 });
    }
    if (body.action === "apply") {
      const result = await applyContent(body.id, actor.id, body.texts);
      if (result === "ok") return Response.json({ ok: true, applied: 1 });
      return Response.json({ error: result === "changed" ? "Mahsulot matni bu orada o‘zgargan, taklif qo‘llanmadi." : result === "empty" ? "Saqlash uchun matn yo‘q." : "Bu taklif endi mavjud emas." }, { status: 409 });
    }
    let applied = 0;
    for (const draftId of new Set(body.ids)) if (await applyContent(draftId, actor.id) === "ok") applied++;
    return Response.json({ ok: true, applied });
  } catch (error) {
    console.error("AI draft decision failed", error);
    return Response.json({ error: "Saqlab bo‘lmadi. Qayta urinib ko‘ring." }, { status: 500 });
  }
}
