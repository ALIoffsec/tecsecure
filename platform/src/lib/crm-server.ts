import type { Prisma } from "@prisma/client";
import type { AdminModule, AuthUser } from "./auth";
import { prisma } from "./prisma";
import { crmAccess, sortTimeline, stageOf, type TimelineEntry } from "./crm";
import { formatMinor } from "./format";

/** Whether this staff member may see a part of the CRM (founders and admins see everything). */
export function crmCan(actor: AuthUser, module: AdminModule) {
  return actor.role === "FOUNDER" || actor.role === "ADMIN" || (actor.role === "STAFF" && actor.permissions.includes(module));
}

export type CrmTile = { key: "messages" | "requests" | "quotes" | "payments" | "receipts" | "wallet" | "mineChats" | "mineRequests"; count: number; href: string };

/** "Today": what waits for staff, each with its count and the list it opens. Only parts the person may see. */
export async function crmToday(actor: AuthUser): Promise<CrmTile[]> {
  const tiles: Promise<CrmTile | null>[] = [
    // Conversations whose latest message staff have not read (any staff member works the inbox).
    prisma.$queryRaw<{ count: bigint }[]>`SELECT COUNT(*)::bigint AS count FROM "PortalConversation" WHERE status = 'OPEN' AND ("staffReadAt" IS NULL OR "lastMessageAt" > "staffReadAt")`
      .then(rows => ({ key: "messages" as const, count: Number(rows[0]?.count ?? 0), href: "/admin/inbox" })),
    crmCan(actor, "REQUESTS") ? prisma.serviceRequest.count({ where: { status: "NEW" } }).then(count => ({ key: "requests" as const, count, href: "/admin?section=requests" })) : Promise.resolve(null),
    crmCan(actor, "PROJECTS") ? prisma.quotation.count({ where: { status: "ISSUED" } }).then(count => ({ key: "quotes" as const, count, href: "/admin?section=projects" })) : Promise.resolve(null),
    crmCan(actor, "PAYMENTS") ? prisma.payment.count({ where: { status: "PENDING" } }).then(count => ({ key: "payments" as const, count, href: "/admin?section=payments" })) : Promise.resolve(null),
    crmCan(actor, "PRODUCTS") ? prisma.order.count({ where: { paymentStatus: "AWAITING_CONFIRMATION" } }).then(count => ({ key: "receipts" as const, count, href: "/admin/orders" })) : Promise.resolve(null),
    crmCan(actor, "WALLET") ? prisma.walletTransaction.count({ where: { status: "PENDING" } }).then(count => ({ key: "wallet" as const, count, href: "/admin?section=wallet" })) : Promise.resolve(null),
    // "Assigned to me": open conversations and requests this person looks after.
    prisma.portalConversation.count({ where: { status: "OPEN", assigneeId: actor.id } }).then(count => ({ key: "mineChats" as const, count, href: "/admin/inbox?status=MINE" })),
    crmCan(actor, "REQUESTS") ? prisma.serviceRequest.count({ where: { assigneeId: actor.id, status: { notIn: ["COMPLETED", "REJECTED", "CANCELLED"] } } }).then(count => ({ key: "mineRequests" as const, count, href: "/admin?section=requests" })) : Promise.resolve(null)
  ];
  return (await Promise.all(tiles)).filter((tile): tile is CrmTile => tile !== null);
}

export type PipelineCard = { id: string; reference: string; status: string; name: string; phone: string; service: string | null; createdAt: string; customerId: string | null };

/** The pipeline's cards: open requests, and those finished in the last 30 days; filtered by text and dates. */
export async function crmPipeline(filter: { q?: string; from?: Date; to?: Date }): Promise<PipelineCard[]> {
  const q = filter.q?.trim();
  const where: Prisma.ServiceRequestWhereInput = {
    status: { notIn: ["REJECTED", "CANCELLED"] },
    OR: [{ status: { not: "COMPLETED" } }, { updatedAt: { gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) } }],
    ...(filter.from || filter.to ? { createdAt: { ...(filter.from ? { gte: filter.from } : {}), ...(filter.to ? { lte: filter.to } : {}) } } : {}),
    ...(q ? { AND: [{ OR: [{ reference: { contains: q, mode: "insensitive" } }, { name: { contains: q, mode: "insensitive" } }, { phone: { contains: q } }, { email: { contains: q, mode: "insensitive" } }] }] } : {})
  };
  const rows = await prisma.serviceRequest.findMany({ where, orderBy: { createdAt: "desc" }, take: 300, select: { id: true, reference: true, status: true, name: true, phone: true, createdAt: true, customerId: true, service: { select: { name: true } } } });
  return rows.filter(row => stageOf(row.status) !== null).map(row => ({ id: row.id, reference: row.reference, status: row.status, name: row.name, phone: row.phone, service: row.service?.name ?? null, createdAt: row.createdAt.toISOString(), customerId: row.customerId }));
}

/** Customers matching a name, email, phone or any of their reference numbers. */
export async function crmSearch(actor: AuthUser, q: string) {
  const text = q.trim().slice(0, 80);
  // Customers' contact details are for staff with a CRM module only.
  if (text.length < 2 || !crmAccess(actor).customers) return [];
  return prisma.user.findMany({
    where: {
      role: "CUSTOMER",
      OR: [
        { name: { contains: text, mode: "insensitive" } }, { email: { contains: text, mode: "insensitive" } }, { phone: { contains: text } },
        { requests: { some: { reference: { contains: text, mode: "insensitive" } } } },
        { orders: { some: { reference: { contains: text, mode: "insensitive" } } } }
      ]
    },
    take: 20, orderBy: { createdAt: "desc" },
    select: { id: true, name: true, email: true, phone: true, createdAt: true }
  });
}

/** One customer on one page: their details, counts and every event in time order. */
export async function crmCustomer(actor: AuthUser, id: string) {
  const access = crmAccess(actor);
  if (!access.customers) return null;
  const customer = await prisma.user.findFirst({ where: { id, role: "CUSTOMER" }, select: { id: true, name: true, email: true, phone: true, createdAt: true, rewardPoints: true } });
  if (!customer) return null;
  const seeRequests = crmCan(actor, "REQUESTS"), seeProjects = crmCan(actor, "PROJECTS"), seePayments = crmCan(actor, "PAYMENTS"), seeOrders = crmCan(actor, "PRODUCTS"), seeWallet = crmCan(actor, "WALLET");
  const [requests, projects, orders, conversations, wallet] = await Promise.all([
    seeRequests ? prisma.serviceRequest.findMany({ where: { customerId: id }, orderBy: { createdAt: "desc" }, take: 100, select: { id: true, reference: true, status: true, createdAt: true, history: { select: { toStatus: true, createdAt: true }, orderBy: { createdAt: "asc" } } } }) : [],
    seeProjects || seePayments ? prisma.project.findMany({ where: { customerId: id }, orderBy: { createdAt: "desc" }, take: 50, select: { id: true, reference: true, status: true, createdAt: true, quotations: { select: { id: true, number: true, status: true, createdAt: true, invoices: { select: { id: true, number: true, status: true, currency: true, createdAt: true, payments: { select: { id: true, reference: true, status: true, amountMinor: true, createdAt: true } } } } } } } }) : [],
    seeOrders ? prisma.order.findMany({ where: { customerId: id }, orderBy: { createdAt: "desc" }, take: 100, select: { id: true, reference: true, status: true, paymentStatus: true, totalMinor: true, createdAt: true } }) : [],
    !access.conversations ? [] : prisma.portalConversation.findMany({ where: { customerId: id }, orderBy: { lastMessageAt: "desc" }, take: 50, select: { id: true, reference: true, subject: true, status: true, lastMessageAt: true, createdAt: true } }),
    seeWallet ? prisma.walletTransaction.findMany({ where: { userId: id }, orderBy: { createdAt: "desc" }, take: 50, select: { id: true, kind: true, status: true, amountMinor: true, createdAt: true } }) : []
  ]);
  const timeline: TimelineEntry[] = [];
  for (const request of requests) {
    timeline.push({ at: request.createdAt.toISOString(), kind: "request", title: request.reference, detail: request.status, href: "/admin?section=requests" });
    for (const change of request.history) timeline.push({ at: change.createdAt.toISOString(), kind: "status", title: request.reference, detail: change.toStatus });
  }
  for (const project of projects) for (const quote of project.quotations) {
    if (seeProjects) timeline.push({ at: quote.createdAt.toISOString(), kind: "quote", title: quote.number, detail: quote.status, href: "/admin?section=projects" });
    for (const invoice of quote.invoices) {
      if (seePayments) timeline.push({ at: invoice.createdAt.toISOString(), kind: "invoice", title: invoice.number, detail: invoice.status, href: "/admin?section=invoices" });
      if (seePayments) for (const payment of invoice.payments) timeline.push({ at: payment.createdAt.toISOString(), kind: "payment", title: payment.reference, detail: `${payment.status} · ${formatMinor(payment.amountMinor, invoice.currency)}`, href: "/admin?section=payments" });
    }
  }
  for (const order of orders) timeline.push({ at: order.createdAt.toISOString(), kind: "order", title: order.reference, detail: `${order.status} · ${order.paymentStatus}`, href: `/admin/orders` });
  for (const conversation of conversations) timeline.push({ at: conversation.lastMessageAt.toISOString(), kind: "message", title: conversation.subject, detail: conversation.status, href: `/admin/inbox/${conversation.id}` });
  return {
    customer: { ...customer, createdAt: customer.createdAt.toISOString() },
    counts: { requests: requests.length, projects: projects.length, orders: orders.length, conversations: conversations.length, wallet: wallet.length },
    latestConversation: conversations[0]?.id ?? null,
    latestRequest: requests.find(request => stageOf(request.status) !== null && request.status !== "COMPLETED")?.id ?? null,
    timeline: sortTimeline(timeline).slice(0, 200)
  };
}
