import { isResponse, requireModuleApi } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { servicePaymentTransitionAllowed } from "@/lib/service-order-rules";
import { releasePromo } from "@/lib/promo";

export const runtime = "nodejs";

type Context = { params: Promise<{ id: string }> };

/** Staff with payments access mark a service order paid (cash or card received) or cancel an unpaid one. */
export async function PATCH(request: Request, context: Context) {
  const actor = await requireModuleApi("PAYMENTS");
  if (isResponse(actor)) return actor;
  const { id } = await context.params;
  if (!/^[A-Za-z0-9_-]{1,40}$/.test(id)) return Response.json({ error: "Buyurtma topilmadi." }, { status: 404 });
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "So‘rov JSON formatida bo‘lishi kerak." }, { status: 400 });
  }
  const to = typeof (body as { paymentStatus?: unknown })?.paymentStatus === "string" ? (body as { paymentStatus: string }).paymentStatus : "";
  if (to !== "PAID" && to !== "CANCELLED") return Response.json({ error: "Holat noto‘g‘ri." }, { status: 400 });

  const result = await prisma.$transaction(async (tx) => {
    // Lock the row so two staff pressing at once cannot both change it.
    const rows = await tx.$queryRaw<{ paymentStatus: string; requestId: string }[]>`SELECT "paymentStatus", "requestId" FROM "ServiceOrder" WHERE "id" = ${id} FOR UPDATE`;
    const current = rows[0];
    if (!current) return { status: 404 as const, error: "Buyurtma topilmadi." };
    if (!servicePaymentTransitionAllowed(current.paymentStatus, to)) return { status: 409 as const, error: "Bu buyurtma holati allaqachon o‘zgargan." };
    const now = new Date();
    const order = await tx.serviceOrder.update({
      where: { id },
      data: to === "PAID" ? { paymentStatus: "PAID", paidAt: now } : { paymentStatus: "CANCELLED", cancelledAt: now },
      select: { id: true, paymentStatus: true, paidAt: true, cancelledAt: true, totalMinor: true, request: { select: { reference: true } } }
    });
    // Cancelled before it was paid: the first-purchase code goes back.
    if (to === "CANCELLED") await releasePromo(tx, order.request.reference);
    await tx.auditLog.create({
      data: { actorId: actor.id, action: to === "PAID" ? "SERVICE_ORDER_PAID" : "SERVICE_ORDER_CANCELLED", entity: "ServiceOrder", entityId: id, metadata: { from: current.paymentStatus, totalMinor: order.totalMinor } }
    });
    return { status: 200 as const, order };
  });
  if (result.status !== 200) return Response.json({ error: result.error }, { status: result.status });
  return Response.json({ order: result.order });
}
