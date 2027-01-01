import { isResponse, requireModuleApi, type AuthUser } from "./auth";
import { prisma } from "./prisma";
import { checkRateLimit } from "./rate-limit";
import { canSeeRequest, type CrmPower } from "./crm-rules";
import { loadCrmPower } from "./crm-desk";

/** The signed-in staff member with what their CRM role allows, or the refusal to send back. */
export async function requireCrm(limit?: string): Promise<{ actor: AuthUser; power: CrmPower } | Response> {
  const actor = await requireModuleApi("REQUESTS");
  if (isResponse(actor)) return actor;
  if (limit && !(await checkRateLimit(limit, actor.id, 300, 60 * 60 * 1000))) return Response.json({ error: "Urinishlar limiti oshdi. Keyinroq urinib ko‘ring." }, { status: 429 });
  return { actor, power: await loadCrmPower(actor) };
}

/** A request this person may open, or null: one out of reach looks the same as one that does not exist. */
export async function reachableRequest(power: CrmPower, me: string, id: string) {
  const request = await prisma.serviceRequest.findUnique({ where: { id }, select: { id: true, status: true, assigneeId: true, technicianId: true, firstResponseAt: true } });
  return request && canSeeRequest(power, me, request) ? request : null;
}

export const requestMissing = () => Response.json({ error: "Ariza topilmadi." }, { status: 404 });
export const notAllowed = () => Response.json({ error: "CRM rolingiz bu amalga ruxsat bermaydi." }, { status: 403 });
