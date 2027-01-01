"use client";

import { useEffect, useState } from "react";
import { useSitePreferences } from "./site-preferences";
import { PUSH_ASKED_KEY, askPushPermission, iosNeedsHomeScreen, pushKey, pushSupported } from "@/lib/push-client";

const words = {
  uz: { text: "Javob kelganda telefon yoki kompyuteringizga xabar beraylikmi? Sayt yopiq bo‘lsa ham keladi.", yes: "Yoqish", no: "Kerak emas", ios: "iPhone’da javoblar haqida bildirishnoma olish uchun: Safari’da «Ulashish» → «Ekranga qo‘shish», keyin saytni ekrandagi belgidan oching." },
  ru: { text: "Сообщить на телефон или компьютер, когда придёт ответ? Работает, даже когда сайт закрыт.", yes: "Включить", no: "Не нужно", ios: "Чтобы получать уведомления об ответах на iPhone: в Safari «Поделиться» → «На экран „Домой“», затем откройте сайт со значка." },
  en: { text: "Shall we tell your phone or computer when a reply arrives? It works even with the site closed.", yes: "Turn on", no: "No thanks", ios: "To get reply notifications on an iPhone: in Safari tap Share → Add to Home Screen, then open the site from that icon." }
} as const;

/** Offers notifications where a reply is being waited for, until the person answers once. */
export function PushOffer() {
  const { locale } = useSitePreferences();
  const [offer, setOffer] = useState<"none" | "ask" | "ios">("none");
  useEffect(() => {
    let alive = true;
    void (async () => {
      try { if (window.localStorage.getItem(PUSH_ASKED_KEY) === "1") return; } catch { /* offer anyway */ }
      const ask = pushSupported() && Notification.permission === "default", ios = !pushSupported() && iosNeedsHomeScreen();
      if ((ask || ios) && await pushKey() && alive) setOffer(ask ? "ask" : "ios");
    })();
    return () => { alive = false; };
  }, []);
  if (offer === "none") return null;
  const w = words[locale];
  function dismiss() {
    try { window.localStorage.setItem(PUSH_ASKED_KEY, "1"); } catch { /* hidden for this visit */ }
    setOffer("none");
  }
  return <div className="panel-card push-offer">
    <p>{offer === "ios" ? w.ios : w.text}</p>
    <div className="push-offer-actions">
      {offer === "ask" && <button type="button" className="button small" onClick={() => void askPushPermission(locale).finally(() => setOffer("none"))}>{w.yes}</button>}
      <button type="button" className="button secondary small" onClick={dismiss}>{w.no}</button>
    </div>
  </div>;
}
