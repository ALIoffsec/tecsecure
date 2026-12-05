import { isResponse, requireOperationsApi } from "@/lib/auth";
import { canHandle } from "@/lib/assignment";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

/** Colleagues a job can be handed to: active staff, with whether each can open requests. Names only. */
export async function GET() {
  const actor = await requireOperationsApi();
  if (isResponse(actor)) return actor;
  const rows = await prisma.user.findMany({ where: { role: { in: ["STAFF", "ADMIN", "FOUNDER"] }, active: true, deletedAt: null }, orderBy: { name: "asc" }, take: 200, select: { id: true, name: true, role: true, active: true, deletedAt: true, permissions: true } });
  const staff = rows.map(row => {
    const person = { ...row, permissions: Array.isArray(row.permissions) ? row.permissions.filter((item): item is string => typeof item === "string") : [] };
    return { id: row.id, name: row.name, requests: canHandle(person, "request") };
  });
  return Response.json({ staff, me: actor.id }, { headers: { "Cache-Control": "no-store" } });
}
