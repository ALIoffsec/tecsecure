"use client";

import { useEffect, useState } from "react";
import { useSitePreferences } from "@/components/site-preferences";
import { askPushPermission, iosNeedsHomeScreen, pushSupported } from "@/lib/push-client";
import { PUSH_GROUPS, type PushGroup } from "@/lib/push-rules";

const words = {
  uz: {
    title: "Telefon va kompyuterga bildirishnoma", off: "Sayt bildirishnomalari hozircha yoqilmagan.", unsupported: "Bu brauzer bildirishnomalarni qo‘llamaydi.",
    ios: "iPhone’da: Safari’da «Ulashish» → «Ekranga qo‘shish», keyin saytni ekrandagi belgidan oching va shu yerda yoqing.",
    denied: "Brauzerda bildirishnomalar taqiqlangan. Ularni brauzer sozlamalarida sayt uchun ruxsat bering.", enable: "Bu qurilmada yoqish", on: "Bu qurilmada yoqilgan",
    devices: (n: number) => `Hisobingizga ulangan qurilmalar: ${n}`, groupsTitle: "Qaysi xabarlar kelsin",
    groups: { orders: "Buyurtmalar", requests: "Arizalar va monitoring", wallet: "Hamyon va TEC", messages: "Javoblar", learning: "Imtihon natijalari", shop: "Do‘kon" } as Record<PushGroup, string>,
    saved: "Saqlandi.", failed: "Saqlab bo‘lmadi."
  },
  ru: {
    title: "Уведомления на телефон и компьютер", off: "Уведомления сайта пока не включены.", unsupported: "Этот браузер не поддерживает уведомления.",
    ios: "На iPhone: в Safari «Поделиться» → «На экран „Домой“», затем откройте сайт со значка и включите здесь.",
    denied: "Уведомления запрещены в браузере. Разрешите их для сайта в настройках браузера.", enable: "Включить на этом устройстве", on: "Включено на этом устройстве",
    devices: (n: number) => `Устройств привязано к аккаунту: ${n}`, groupsTitle: "Какие сообщения присылать",
    groups: { orders: "Заказы", requests: "Заявки и мониторинг", wallet: "Кошелёк и TEC", messages: "Ответы", learning: "Результаты экзаменов", shop: "Магазин" } as Record<PushGroup, string>,
    saved: "Сохранено.", failed: "Не удалось сохранить."
  },
  en: {
    title: "Phone and computer notifications", off: "Site notifications are not switched on yet.", unsupported: "This browser does not support notifications.",
    ios: "On an iPhone: in Safari tap Share → Add to Home Screen, then open the site from that icon and switch them on here.",
    denied: "Notifications are blocked in the browser. Allow them for this site in the browser settings.", enable: "Turn on for this device", on: "On for this device",
    devices: (n: number) => `Devices linked to your account: ${n}`, groupsTitle: "Which news to send",
    groups: { orders: "Orders", requests: "Requests and monitoring", wallet: "Wallet and TEC", messages: "Replies", learning: "Exam results", shop: "Shop" } as Record<PushGroup, string>,
    saved: "Saved.", failed: "Could not save."
  }
} as const;

/** Notifications on this device, and which kinds of news may arrive, as one grouped list. */
export function PushSettings() {
  const { locale } = useSitePreferences();
  const w = words[locale];
  const [state, setState] = useState<{ available: boolean; groups: PushGroup[]; devices: number } | null>(null);
  const [permission, setPermission] = useState<NotificationPermission | "unsupported">("default");
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    setPermission(pushSupported() ? Notification.permission : "unsupported");
    void fetch("/api/portal/push-settings").then(response => response.ok ? response.json() : null).then(data => { if (data) setState(data); }).catch(() => undefined);
  }, []);

  if (!state) return null;
  async function toggle(group: PushGroup, on: boolean) {
    if (!state) return;
    const groups = on ? [...state.groups, group] : state.groups.filter(item => item !== group);
    setState({ ...state, groups });
    const response = await fetch("/api/portal/push-settings", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ groups }) }).catch(() => null);
    setMessage(response?.ok ? { ok: true, text: w.saved } : { ok: false, text: w.failed });
  }

  return <section className="cab-settings-section" aria-labelledby="push-title">
    <h2 id="push-title">{w.title}</h2>
    {!state.available ? <p>{w.off}</p> : <>
      {permission === "unsupported" && <p>{iosNeedsHomeScreen() ? w.ios : w.unsupported}</p>}
      {permission === "denied" && <p>{w.denied}</p>}
      {permission === "default" && <button type="button" className="button" onClick={() => void askPushPermission(locale).then(result => { setPermission(result); if (result === "granted") setState({ ...state, devices: state.devices + 1 }); })}>{w.enable}</button>}
      {permission === "granted" && <p className="small muted">{w.on}</p>}
      <p className="small muted">{w.devices(state.devices)}</p>
      <h3 className="role-cert-sub">{w.groupsTitle}</h3>
      <ul className="cab-group">{PUSH_GROUPS.map(group => <li key={group}><label className="cab-group-row is-static">
        <span className="cab-group-label">{w.groups[group]}</span>
        <input className="switch" type="checkbox" role="switch" checked={state.groups.includes(group)} onChange={event => void toggle(group, event.target.checked)} />
      </label></li>)}</ul>
    </>}
    {message && <p className={`notice ${message.ok ? "success" : "error"}`} role={message.ok ? "status" : "alert"}>{message.text}</p>}
  </section>;
}
