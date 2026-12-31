import { revalidatePath } from "next/cache";
import { isResponse, requireModuleApi } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getRoleCertification, roleCertificationEditSchema } from "@/lib/role-certifications";
import { loadRoleCertification } from "@/lib/role-certifications-server";

export const runtime = "nodejs";

type Context = { params: Promise<{ slug: string }> };

/**
 * Saves a certificate as staff edited it (content staff only). Opening it needs a price, so an exam can
 * never start for free by mistake. Every save is audited with the fields that changed; certificates
 * already issued keep the name and acronym they were issued with.
 */
export async function PUT(request: Request, context: Context) {
  const actor = await requireModuleApi("CONTENT");
  if (isResponse(actor)) return actor;
  const { slug } = await context.params;
  if (!getRoleCertification(slug)) return Response.json({ error: "Sertifikat topilmadi." }, { status: 404 });
  const parsed = roleCertificationEditSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Maydonlarni tekshiring: har bir matn uch tilda to‘ldirilsin.", details: parsed.error.flatten() }, { status: 400 });
  const { status, ...data } = parsed.data;
  if (status === "OPEN" && data.priceTec === null) return Response.json({ error: "Imtihonni ochishdan oldin narxini (TEC) yozing." }, { status: 409 });
  if (data.soloPriceTec != null && data.priceTec !== null && data.soloPriceTec <= data.priceTec) return Response.json({ error: "Modulsiz bilet narxi oddiy narxdan yuqori bo‘lishi kerak." }, { status: 409 });
  if (status === "OPEN" && (data.requiredModules.length === 0 && data.requiredLabs.length === 0)) return Response.json({ error: "Kamida bitta modul yoki laboratoriya biriktiring." }, { status: 409 });
  const before = await loadRoleCertification(slug);
  const changed = before ? (Object.keys(parsed.data) as (keyof typeof parsed.data)[]).filter(key => JSON.stringify(before[key]) !== JSON.stringify(parsed.data[key])) : [];
  await prisma.$transaction([
    prisma.roleCertification.upsert({ where: { slug }, create: { slug, status, data }, update: { status, data } }),
    prisma.auditLog.create({ data: { actorId: actor.id, action: "ROLE_CERTIFICATION_UPDATED", entity: "RoleCertification", entityId: slug, metadata: { changed, status } } })
  ]);
  for (const path of ["/learning", "/learning/certifications", `/learning/certifications/${slug}`, "/portal/certificates"]) revalidatePath(path);
  return Response.json({ ok: true, certification: await loadRoleCertification(slug) });
}
