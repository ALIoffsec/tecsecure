import { z } from "zod";
import { isResponse, requireModuleApi } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { checkRateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";
const schema = z.object({ body: z.string().trim().min(1).max(2000), mediaId: z.string().min(1).max(40).nullable().optional() });

/** Internal notes on a request (never shown to the customer), newest last. REQUESTS module. */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const actor = await requireModuleApi("REQUESTS");
  if (isResponse(actor)) return actor;
  const { id } = await params;
  const notes = await prisma.requestNote.findMany({ where: { requestId: id }, orderBy: { createdAt: "asc" }, take: 200, select: { id: true, body: true, mediaId: true, createdAt: true, author: { select: { name: true } } } });
  return Response.json({ notes }, { headers: { "Cache-Control": "no-store" } });
}

/** Adds an internal note, optionally with a photo uploaded with scope REQUESTS (e.g. a photo of the site). */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const actor = await requireModuleApi("REQUESTS");
  if (isResponse(actor)) return actor;
  if (!(await checkRateLimit("request-note", actor.id, 120, 60 * 60 * 1000))) return Response.json({ error: "Urinishlar limiti oshdi. Keyinroq urinib ko‘ring." }, { status: 429 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Izoh 1–2000 belgi bo‘lsin." }, { status: 400 });
  const { id } = await params;
  const exists = await prisma.serviceRequest.findUnique({ where: { id }, select: { id: true } });
  if (!exists) return Response.json({ error: "Ariza topilmadi." }, { status: 404 });
  if (parsed.data.mediaId && !(await prisma.mediaAsset.findFirst({ where: { id: parsed.data.mediaId, mimeType: { startsWith: "image/" } }, select: { id: true } }))) {
    return Response.json({ error: "Rasm topilmadi." }, { status: 400 });
  }
  const note = await prisma.requestNote.create({ data: { requestId: id, authorId: actor.id, body: parsed.data.body, mediaId: parsed.data.mediaId ?? null }, select: { id: true, body: true, mediaId: true, createdAt: true, author: { select: { name: true } } } });
  await prisma.auditLog.create({ data: { actorId: actor.id, action: "REQUEST_NOTE_ADDED", entity: "ServiceRequest", entityId: id } });
  return Response.json({ note });
}
