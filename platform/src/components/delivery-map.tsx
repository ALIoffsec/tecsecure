"use client";

import { useEffect, useRef, useState } from "react";
import { SiteDialog } from "./site-dialog";
import { MAP_FRAME_PATH, MAP_MESSAGE, readMapEvent, type MapCoords } from "@/lib/map-frame";
import { useSitePreferences } from "./site-preferences";
import { loadUzMap, placeAt, type PointPlace } from "@/lib/uz-places";

type Coords = MapCoords;

export function DeliveryMap({ value, address, onChange }: {
  value: Coords | null;
  address: string;
  /** `place` is the region and town of a newly chosen point, when the point is in the country. */
  onChange: (coords: Coords, address?: string, place?: PointPlace) => void;
}) {
  const { locale } = useSitePreferences();
  const container = useRef<HTMLIFrameElement>(null);
  const onChangeRef = useRef(onChange);
  const valueRef = useRef(value);
  const localeRef = useRef(locale);
  /** Counts chosen points, so a slow answer for an earlier one is dropped. */
  const turn = useRef(0);
  const [found, setFound] = useState("");
  /** The last point is in another country: it is not taken and cannot be confirmed. */
  const [abroad, setAbroad] = useState(false);
  const [open, setOpen] = useState(false);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const [apiKey, setApiKey] = useState("");
  const [apiKeyLoaded, setApiKeyLoaded] = useState(false);
  const [apiKeyError, setApiKeyError] = useState(false);
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState("");
  /** Raised by "try again": a new frame starts from nothing. */
  const [attempt, setAttempt] = useState(0);

  useEffect(() => { onChangeRef.current = onChange; valueRef.current = value; localeRef.current = locale; }, [onChange, value, locale]);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/public/integrations/yandex-maps", { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error(`Map configuration request failed: ${response.status}`);
        const result: unknown = await response.json();
        if (typeof result !== "object" || result === null || !("apiKey" in result) || typeof result.apiKey !== "string") {
          throw new Error("Map configuration response has an invalid format.");
        }
        if (!cancelled) setApiKey(result.apiKey);
      })
      .catch((error: unknown) => {
        console.error("Yandex Maps configuration could not be loaded", error instanceof Error ? error.name : "UnknownError");
        if (!cancelled) setApiKeyError(true);
      })
      .finally(() => { if (!cancelled) setApiKeyLoaded(true); });
    return () => { cancelled = true; };
  }, []);

  const tellMap = (type: "show" | "pick", coords: Coords) => container.current?.contentWindow?.postMessage({ source: MAP_MESSAGE, type, coords }, window.location.origin);

  useEffect(() => {
    if (!open || !apiKey) return;
    setState("loading");
    setError("");
    setAbroad(false);
    let refused = false;
    void loadUzMap().catch(() => undefined);
    const choose = (coords: Coords) => {
      const mine = ++turn.current;
      setError("");
      setFound("");
      setAbroad(false);
      refused = false;
      loadUzMap().then(map => {
        if (mine !== turn.current) return;
        const place = placeAt(map, coords[0], coords[1], localeRef.current);
        if (!place) { refused = true; setAbroad(true); setError("Bu nuqta O‘zbekiston hududida emas. Boshqa nuqtani tanlang."); return; }
        setFound(place.label);
        onChangeRef.current(coords, undefined, place);
      }, () => {
        if (mine !== turn.current) return;
        onChangeRef.current(coords);
        setError("Viloyat va tumanni aniqlab bo‘lmadi. Ularni qo‘lda kiriting.");
      });
    };
    const listen = (event: MessageEvent) => {
      if (event.origin !== window.location.origin || !container.current || event.source !== container.current.contentWindow) return;
      const message = readMapEvent(event.data);
      if (!message) return;
      if (message.type === "point") {
        // The frame sends a point at once, and a second time if Yandex knows its street.
        if (!message.address) choose(message.coords);
        else if (!refused) onChangeRef.current(message.coords, message.address);
        return;
      }
      setState(message.type);
      if (message.type === "ready" && valueRef.current) tellMap("show", valueRef.current);
    };
    window.addEventListener("message", listen);
    // A frame that never answers (no internet, a blocked host) must not say "loading" for ever.
    const timer = setTimeout(() => setState(current => current === "loading" ? "error" : current), 30_000);
    return () => { window.removeEventListener("message", listen); clearTimeout(timer); };
  }, [open, apiKey, attempt]);

  function useMyLocation() {
    setError("");
    if (!navigator.geolocation) {
      setError("Brauzer joylashuvni aniqlashni qo‘llamaydi.");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const coords: Coords = [position.coords.latitude, position.coords.longitude];
        setLocating(false);
        if (coords[0] < 37 || coords[0] > 46 || coords[1] < 55 || coords[1] > 74) {
          setError("Tanlangan manzil O‘zbekiston hududidan tashqarida.");
          return;
        }
        tellMap("pick", coords);
      },
      (issue) => {
        setLocating(false);
        setError(issue.code === issue.PERMISSION_DENIED
          ? "Joylashuvga ruxsat berilmadi. Brauzer sozlamalarida ruxsat bering yoki xaritada nuqtani tanlang."
          : "Joylashuvni aniqlab bo‘lmadi. Xaritada nuqtani tanlang.");
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 30000 }
    );
  }

  if (!apiKeyLoaded || !apiKey) return <p className="small muted">{apiKeyError
    ? "Xarita sozlamasini yuklab bo‘lmadi. Manzilni qo‘lda kiriting."
    : apiKeyLoaded
      ? "Xarita ulanmagan. Manzilni qo‘lda kiriting."
      : "Xarita sozlamasi tekshirilmoqda…"}</p>;
  return <>
    <div className="shop-map-picker">
      <div className="shop-map-summary">
        <span className="shop-map-pin" aria-hidden="true">⌖</span>
        <div>
          <strong>{address || found || (value ? "Xaritadagi nuqta tanlangan" : "Manzil tanlanmagan")}</strong>
          <span className="small muted">{value ? "Yetkazish nuqtasi belgilandi" : "Xaritadan yoki joriy joylashuvingizdan tanlang"}</span>
        </div>
      </div>
      <button className="button" type="button" onClick={() => setOpen(true)}>
        {value ? "Manzilni o‘zgartirish" : "Xaritada manzil tanlash"}
      </button>
    </div>
    {open && <SiteDialog className="shop-map-dialog" title="Yetkazish manzilini tanlang" onClose={() => setOpen(false)}>
        <div className="shop-map-toolbar">
          <p className="small muted">Uyingiz yoki ofisingiz turgan joyni bosing: viloyat va tuman o‘zi to‘ladi. <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">Chegaralar: © OpenStreetMap</a></p>
        </div>
        {state === "error" && <p className="shop-map-error" role="alert">Xarita yuklanmadi. Manzilni qo‘lda yozsangiz ham bo‘ladi. <button className="text-link" type="button" onClick={() => setAttempt(count => count + 1)}>Qayta urinish</button></p>}
        <div className="shop-map-canvas-wrap">
          <iframe key={attempt} ref={container} src={MAP_FRAME_PATH} className="shop-map-canvas" title="Yetkazish manzilini tanlash xaritasi" />
          <button className="shop-map-locate" type="button" onClick={useMyLocation} disabled={locating || state !== "ready"} aria-label="Mening joylashuvim" title="Mening joylashuvim">
            {locating ? <span className="shop-map-spinner" aria-hidden="true" /> : <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2v3m0 14v3M2 12h3m14 0h3M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10Zm0 3v4m-2-2h4" /></svg>}
          </button>
          {state === "loading" && <p className="shop-map-status" role="status">Xarita yuklanmoqda…</p>}
          {error && <p className="shop-map-status" role="alert">{error}</p>}
        </div>
        <footer className="shop-map-dialog-foot">
          <span className="small muted">{value && !abroad ? (found || "Tanlangan nuqtani tekshirib tasdiqlang.") : "Nuqta tanlanmaguncha tasdiqlash mumkin emas."}</span>
          <button className="button" type="button" disabled={!value || abroad} onClick={() => setOpen(false)}>Manzilni tasdiqlash</button>
        </footer>
    </SiteDialog>}
  </>;
}
