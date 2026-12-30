"use client";

import Link from "next/link";
import { useSitePreferences } from "./site-preferences";

const words = {
  uz: { label: "Laboratoriya turi", labs: "Laboratoriyalar", ctf: "CTF" },
  ru: { label: "Тип лаборатории", labs: "Лаборатории", ctf: "CTF" },
  en: { label: "Lab type", labs: "Labs", ctf: "CTF" }
} as const;

export type LabsView = "labs" | "ctf";

/** The two views of Labs as links, so each has its own address; shown under the page title. */
export function LabsFilter({ current }: { current: LabsView }) {
  const { locale } = useSitePreferences();
  const w = words[locale];
  return <nav className="learn-filter" aria-label={w.label}>
    {(["labs", "ctf"] as const).map(view => <Link key={view} className={`shop-chip${current === view ? " is-active" : ""}`} href={view === "labs" ? "/learning/labs" : `/learning/labs?tur=${view}`} aria-current={current === view ? "true" : undefined}>{w[view]}</Link>)}
  </nav>;
}
