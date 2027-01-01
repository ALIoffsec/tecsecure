import { requireAdminPage } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { canSeeNavItem, adminNav, type AdminNavBadge } from "@/lib/admin-nav";
import { loadCrmPower, requestScope, unreadConversations } from "@/lib/crm-desk";
import { AdminShell } from "@/components/admin-shell";

/**
 * Every admin page sits in one frame (components/admin-shell.tsx): the same side menu, the current item
 * marked, sign out at the bottom. The counts beside the items are what waits for staff, each only for
 * someone who may open that item.
 */
export default async function AdminLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const actor = await requireAdminPage();
  const may = (badge: AdminNavBadge) => adminNav.some(item => item.badge === badge && canSeeNavItem(actor, item));
  const none = Promise.resolve(0);
  const power = await loadCrmPower(actor);
  const [inbox, requests, payments, wallet, orders, shops] = await Promise.all([
    may("inbox") ? unreadConversations(power, actor.id) : none,
    may("requests") ? prisma.serviceRequest.count({ where: { status: "NEW", ...requestScope(power, actor.id) } }) : none,
    may("payments") ? prisma.payment.count({ where: { status: "PENDING" } }) : none,
    may("wallet") ? prisma.walletTransaction.count({ where: { status: "PENDING" } }) : none,
    may("orders") ? prisma.order.count({ where: { status: "NEW" } }) : none,
    // Everything on the sellers page that waits for staff: applications, listings, payouts, buyers' complaints.
    may("shops") ? Promise.all([
      prisma.shop.count({ where: { status: "PENDING" } }),
      prisma.product.count({ where: { shopId: { not: null }, moderation: "PENDING", status: { not: "ARCHIVED" } } }),
      prisma.shopPayout.count({ where: { status: "REQUESTED" } }),
      prisma.shopOrder.count({ where: { disputedAt: { not: null }, disputeResolvedAt: null } })
    ]).then(counts => counts.reduce((sum, count) => sum + count, 0)) : none
  ]);
  return <AdminShell role={actor.role} permissions={actor.permissions} badges={{ inbox, requests, payments, wallet, orders, shops }}>{children}</AdminShell>;
}
