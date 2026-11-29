"use client";

import Link from "next/link";
import { useState } from "react";
import { useSitePreferences } from "@/components/site-preferences";
import { CertificateBadge } from "@/components/certificate-badge";
import { formatDate } from "@/lib/format";
import type { Locale3 } from "@/lib/role-certifications";
import type { ArtTheme } from "@/lib/certificate-art";

const words = {
  uz: {
    title: "Sertifikatlarim", earned: "Olingan sertifikatlar", issued: "Berilgan", id: "ID", verify: "Tekshirish havolasi", share: "Ulashish", copied: "Havola nusxalandi",
    previous: "avvalgi dastur", level: "Amaliyotchi", next: "Keyingi sertifikat", forRole: "Kim uchun", progress: (m: number, mt: number, l: number, lt: number) => `${m} / ${mt} modul, ${l} / ${lt} lab tayyor`,
    prepare: "Tayyorlanishni boshlash", enroll: "Imtihonga yozilish", empty: "Birinchi sertifikatingiz shu yerda turadi", emptyLine: "Sizga eng mos sertifikat:"
  },
  ru: {
    title: "Мои сертификаты", earned: "Полученные сертификаты", issued: "Выдан", id: "ID", verify: "Ссылка для проверки", share: "Поделиться", copied: "Ссылка скопирована",
    previous: "прежняя программа", level: "Практик", next: "Следующий сертификат", forRole: "Для кого", progress: (m: number, mt: number, l: number, lt: number) => `модулей ${m} / ${mt}, лабораторий ${l} / ${lt}`,
    prepare: "Начать подготовку", enroll: "Записаться на экзамен", empty: "Здесь будет ваш первый сертификат", emptyLine: "Самый подходящий для вас сертификат:"
  },
  en: {
    title: "My certificates", earned: "Earned certificates", issued: "Issued", id: "ID", verify: "Verification link", share: "Share", copied: "Link copied",
    previous: "previous programme", level: "Practitioner", next: "Next certificate", forRole: "For", progress: (m: number, mt: number, l: number, lt: number) => `${m} / ${mt} modules, ${l} / ${lt} labs done`,
    prepare: "Start preparing", enroll: "Book the exam", empty: "Your first certificate will sit here", emptyLine: "The certificate that suits you best:"
  }
} as const;

export type EarnedCertificate = { code: string; slug: string; acronym: string; title: string; accent: string; issuedAt: string; legacy: boolean; artName?: string; theme?: ArtTheme };
export type CertificateSuggestion = { slug: string; acronym: string; title: Locale3; role: Locale3; proves: Locale3; modules: number; modulesTotal: number; labs: number; labsTotal: number; ready: boolean; open: boolean; artName: string; theme: ArtTheme };

function ShareButton({ code }: { code: string }) {
  const { locale } = useSitePreferences();
  const w = words[locale];
  const [done, setDone] = useState(false);
  return <button type="button" className="button secondary" onClick={() => {
    void navigator.clipboard?.writeText(`${window.location.origin}/verify/${code}`).then(() => { setDone(true); window.setTimeout(() => setDone(false), 2200); }).catch(() => undefined);
  }}>{done ? w.copied : w.share}</button>;
}

/** "My certificates" in the profile: what was earned (with its badge and links), then what to aim for next. */
export function CertificatesView({ earned, suggestions }: { earned: EarnedCertificate[]; suggestions: CertificateSuggestion[] }) {
  const { locale } = useSitePreferences();
  const w = words[locale];
  const card = (item: CertificateSuggestion) => <li className="cab-cert-next" key={item.slug}>
    <CertificateBadge slug={item.slug} acronym={item.acronym} level={w.level} name={item.artName} theme={item.theme} size={84} />
    <div className="cab-cert-text">
      <strong>{item.title[locale]}</strong>
      <small>{w.forRole}: {item.role[locale]}</small>
      <p>{item.proves[locale]}</p>
      <small className="cab-cert-progress">{w.progress(item.modules, item.modulesTotal, item.labs, item.labsTotal)}</small>
      <Link className="button" href={`/learning/certifications/${item.slug}`}>{item.ready && item.open ? w.enroll : w.prepare}</Link>
    </div>
  </li>;
  return <>
    <h1 className="cab-title" tabIndex={-1}>{w.title}</h1>
    {earned.length > 0
      ? <section className="cab-settings-section" aria-labelledby="cert-earned">
        <h2 id="cert-earned">{w.earned}</h2>
        <ul className="cab-cert-list">{earned.map(item => <li className="cab-cert-card" key={item.code}>
          <CertificateBadge slug={item.slug} acronym={item.acronym} level={w.level} name={item.artName} theme={item.theme} accent={item.accent} legacyLabel={item.legacy ? w.previous : undefined} size={96} />
          <div className="cab-cert-text">
            <strong>{item.title}</strong>
            <small>{item.acronym}{item.legacy ? ` · ${w.previous}` : ""}</small>
            <small>{w.issued}: {formatDate(item.issuedAt)} · {w.id}: <span className="cab-cert-code">{item.code}</span></small>
            <div className="journey-actions">
              <Link className="button secondary" href={`/verify/${item.code}`}>{w.verify}</Link>
              <ShareButton code={item.code} />
            </div>
          </div>
        </li>)}</ul>
      </section>
      : <section className="cab-settings-section cab-cert-empty">
        <h2>{w.empty}</h2>
        {suggestions[0] && <><p>{w.emptyLine}</p><ul className="cab-cert-list">{card(suggestions[0])}</ul></>}
      </section>}
    {(earned.length > 0 ? suggestions : suggestions.slice(1)).length > 0 && <section className="cab-settings-section" aria-labelledby="cert-next">
      <h2 id="cert-next">{w.next}</h2>
      <ul className="cab-cert-list">{(earned.length > 0 ? suggestions : suggestions.slice(1)).map(card)}</ul>
    </section>}
  </>;
}
