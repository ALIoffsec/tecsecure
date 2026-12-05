"use client";

import { useState } from "react";
import { useSitePreferences } from "@/components/site-preferences";
import { formatMinor } from "@/lib/format";
import { serviceSlotLabel, type ServiceVisitSlot } from "@/lib/service-order-rules";

export type ServiceOrderSummary = {
  id: string;
  paymentMethod: string;
  paymentStatus: string;
  subtotalMinor: number;
  discountMinor: number;
  totalMinor: number;
  currency: string;
  promoCode: string | null;
  visitDate: string;
  visitSlot: string;
  items: { id: string; name: string; unitPriceMinor: number | null; quantity: number }[];
};

const words = {
  uz: { title: "Xizmat buyurtmasi", visit: "Tashrif", method: "To‘lov", cash: "Naqd (mutaxassis kelganda)", card: "Karta o‘tkazmasi", status: "To‘lov holati", UNPAID: "To‘lanmagan", PAID: "To‘langan", CANCELLED: "Bekor qilingan", total: "Jami (boshlang‘ich)", discount: "Chegirma", afterVisit: "narx kelishiladi", markPaid: "To‘lov olindi", cancel: "Bekor qilish", confirmPaid: "To‘lov olinganini tasdiqlaysizmi?", confirmCancel: "Buyurtmani bekor qilasizmi?", failed: "Saqlab bo‘lmadi" },
  ru: { title: "Заказ услуг", visit: "Визит", method: "Оплата", cash: "Наличными (при визите)", card: "Перевод на карту", status: "Статус оплаты", UNPAID: "Не оплачен", PAID: "Оплачен", CANCELLED: "Отменён", total: "Итого (начальная)", discount: "Скидка", afterVisit: "цена договорная", markPaid: "Оплата получена", cancel: "Отменить", confirmPaid: "Подтвердить получение оплаты?", confirmCancel: "Отменить заказ?", failed: "Не удалось сохранить" },
  en: { title: "Service order", visit: "Visit", method: "Payment", cash: "Cash (on the visit)", card: "Card transfer", status: "Payment status", UNPAID: "Unpaid", PAID: "Paid", CANCELLED: "Cancelled", total: "Total (starting)", discount: "Discount", afterVisit: "price agreed", markPaid: "Payment received", cancel: "Cancel", confirmPaid: "Confirm the payment was received?", confirmCancel: "Cancel this order?", failed: "Could not save" }
} as const;

/** Lines, total and payment status of a service order, on the request card (admin, staff app, cabinet). */
export function ServiceOrderPanel({ order, canManage = false }: { order: ServiceOrderSummary; canManage?: boolean }) {
  const { locale } = useSitePreferences();
  const w = words[locale];
  const [status, setStatus] = useState(order.paymentStatus);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const statusLabel = status === "PAID" ? w.PAID : status === "CANCELLED" ? w.CANCELLED : w.UNPAID;

  async function change(to: "PAID" | "CANCELLED") {
    if (!window.confirm(to === "PAID" ? w.confirmPaid : w.confirmCancel)) return;
    setBusy(true); setError("");
    try {
      const response = await fetch(`/api/admin/service-orders/${order.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ paymentStatus: to }) });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(typeof result.error === "string" ? result.error : w.failed);
      setStatus(result.order?.paymentStatus ?? to);
    } catch (issue) {
      setError(issue instanceof Error ? issue.message : w.failed);
    } finally {
      setBusy(false);
    }
  }

  return <div className="service-order-panel">
    <strong>{w.title}</strong>
    <ul className="service-order-lines">
      {order.items.map((item) => <li key={item.id}>
        <span>{item.name} × {item.quantity}</span>
        <span>{item.unitPriceMinor !== null ? formatMinor(item.unitPriceMinor * item.quantity, order.currency, locale) : w.afterVisit}</span>
      </li>)}
    </ul>
    {order.discountMinor > 0 && <p className="small">{w.discount}{order.promoCode ? ` (${order.promoCode})` : ""}: −{formatMinor(order.discountMinor, order.currency, locale)}</p>}
    <p><strong>{w.total}:</strong> {formatMinor(order.totalMinor, order.currency, locale)}</p>
    <p className="small">{w.visit}: {order.visitDate}, {serviceSlotLabel[order.visitSlot as ServiceVisitSlot] ?? order.visitSlot} · {w.method}: {order.paymentMethod === "CASH" ? w.cash : w.card}</p>
    <p className="small">{w.status}: <span className={`service-order-status is-${status.toLowerCase()}`}>{statusLabel}</span></p>
    {canManage && status === "UNPAID" && <div className="hero-actions">
      <button type="button" className="button small" disabled={busy} onClick={() => change("PAID")}>{w.markPaid}</button>
      <button type="button" className="button danger small" disabled={busy} onClick={() => change("CANCELLED")}>{w.cancel}</button>
    </div>}
    {error && <p className="form-error" role="alert">{error}</p>}
  </div>;
}
