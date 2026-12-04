"use client";

import { useEffect, useState } from "react";
import { useSitePreferences } from "./site-preferences";
import { SiteDialog } from "./site-dialog";
import { cityById, defaultCityId, nearestCity, searchCities, type City } from "@/lib/locations";
import { regionCodes, regionNames } from "@/lib/delivery";

const STORAGE_KEY = "tecsecure-city";
const EVENT = "tecsecure-city";

const words = {
  uz: { title: "Joylashuv", detect: "Joylashuvimni aniqlash", detecting: "Aniqlanmoqda…", denied: "Brauzer joylashuvni bermadi. Shaharni ro‘yxatdan tanlang.", far: "Yaqin shahar topilmadi. Ro‘yxatdan tanlang.", unsupported: "Bu brauzer joylashuvni aniqlay olmaydi.", search: "Shahar yoki viloyat", none: "Hech narsa topilmadi.", choose: "Joylashuvni tanlash", privacy: "Koordinatalar qurilmangizdan chiqmaydi: eng yaqin shahar shu yerda hisoblanadi." },
  ru: { title: "Местоположение", detect: "Определить моё местоположение", detecting: "Определяем…", denied: "Браузер не дал доступ к местоположению. Выберите город из списка.", far: "Ближайший город не найден. Выберите из списка.", unsupported: "Этот браузер не умеет определять местоположение.", search: "Город или область", none: "Ничего не найдено.", choose: "Выбрать местоположение", privacy: "Координаты не покидают ваше устройство: ближайший город считается здесь." },
  en: { title: "Location", detect: "Find my location", detecting: "Finding…", denied: "The browser did not share your location. Pick a city from the list.", far: "No nearby city found. Pick one from the list.", unsupported: "This browser cannot find your location.", search: "City or region", none: "Nothing found.", choose: "Choose a location", privacy: "Your coordinates stay on your device: the nearest city is worked out here." }
} as const;

function readCity(): City {
  try { return cityById(window.localStorage.getItem(STORAGE_KEY)) ?? cityById(defaultCityId)!; } catch { return cityById(defaultCityId)!; }
}

/** Saves the visitor's city on this device; checkout and the request form read it. */
export function chooseCity(id: string) {
  if (!cityById(id)) return;
  try { window.localStorage.setItem(STORAGE_KEY, id); } catch { /* private mode: lasts this visit */ }
  window.dispatchEvent(new Event(EVENT));
}

/** The visitor's city: the one they chose before, otherwise Tashkent. Null until the page has mounted. */
export function useChosenCity(): City | null {
  const [city, setCity] = useState<City | null>(null);
  useEffect(() => {
    const update = () => setCity(readCity());
    update();
    window.addEventListener(EVENT, update);
    window.addEventListener("storage", update);
    return () => { window.removeEventListener(EVENT, update); window.removeEventListener("storage", update); };
  }, []);
  return city;
}

/** Whether a city was ever chosen (or found) on this device, as opposed to the Tashkent default. */
export function hasChosenCity(): boolean {
  try { return Boolean(cityById(window.localStorage.getItem(STORAGE_KEY))); } catch { return false; }
}

function PinIcon() {
  return <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21Z" /><circle cx="12" cy="9.5" r="2.5" /></svg>;
}

/**
 * The location pill at the top of the home page. The browser's location prompt opens only when the visitor
 * presses "Find my location" inside the sheet, never on page load.
 */
export function LocationPill() {
  const { locale } = useSitePreferences();
  const w = words[locale];
  const city = useChosenCity();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<"" | "detecting" | "denied" | "far" | "unsupported">("");
  const shown = city ?? cityById(defaultCityId)!;
  const matches = searchCities(query, region => regionNames[locale][region]);

  function close() { setOpen(false); setQuery(""); setStatus(""); }
  function pick(id: string) { chooseCity(id); close(); }
  function detect() {
    if (!("geolocation" in navigator)) { setStatus("unsupported"); return; }
    setStatus("detecting");
    navigator.geolocation.getCurrentPosition(position => {
      const found = nearestCity(position.coords.latitude, position.coords.longitude);
      if (found) pick(found.id); else setStatus("far");
    }, () => setStatus("denied"), { enableHighAccuracy: false, timeout: 10000, maximumAge: 600000 });
  }

  return <>
    <button type="button" className="location-pill" onClick={() => setOpen(true)} aria-haspopup="dialog" aria-label={`${w.choose}: ${shown.name[locale]}`}>
      <PinIcon /><span className="location-pill-name">{shown.name[locale]}</span><span className="location-pill-caret" aria-hidden="true">▾</span>
    </button>
    {open && <SiteDialog title={w.title} className="site-dialog location-sheet" onClose={close}>
      <button type="button" className="button location-detect" disabled={status === "detecting"} aria-busy={status === "detecting"} onClick={detect}><PinIcon />{status === "detecting" ? w.detecting : w.detect}</button>
      <p className="small muted location-privacy">{status && status !== "detecting" ? w[status] : w.privacy}</p>
      <input className="input location-search" type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder={w.search} aria-label={w.search} />
      <div className="location-list">
        {matches.length === 0 && <p className="muted">{w.none}</p>}
        {regionCodes.filter(region => matches.some(item => item.region === region)).map(region => <section key={region}>
          <h3>{regionNames[locale][region]}</h3>
          <ul className="cab-group">{matches.filter(item => item.region === region).map(item => <li key={item.id}>
            <button type="button" className="cab-group-row" aria-pressed={item.id === shown.id} onClick={() => pick(item.id)}>
              <span className="cab-group-label">{item.name[locale]}</span>{item.id === shown.id && <span className="location-check" aria-hidden="true">✓</span>}
            </button>
          </li>)}</ul>
        </section>)}
      </div>
    </SiteDialog>}
  </>;
}

