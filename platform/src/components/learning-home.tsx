"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useSitePreferences } from "./site-preferences";
import { UiIcon } from "./ui-icon";
import { useLearningCatalog } from "./learning-catalog-context";
import { LearningCardArt, getPathArtCategory } from "./learning-card-art";
import { useLearningText } from "./learning-shared";
import { CertificateArt } from "./certificate-badge";
import { certificateArtName, type RoleCertification } from "@/lib/role-certifications";
import type { Category } from "@/lib/learning-demo";

type Direction = "network" | "security" | "cctv";
const directionCategories: Record<Direction, Category[]> = { network: ["networking"], security: ["security", "systems"], cctv: ["physical"] };
const certDirection: Record<string, Direction> = { tcna: "network", tcsa: "security", tcpt: "security", tcsd: "cctv" };

const words = {
  uz: {
    title: "IT va kiberxavfsizlikni amalda o‘rganing", directions: { network: "Tarmoq", security: "Kiberxavfsizlik", cctv: "Videokuzatuv" }, all: "Hammasi",
    resume: "Davom ettirish", resumeLine: (p: number) => `${p}% tayyor`,
    paths: "Yo‘llar", jobRole: "Kasb yo‘li", skill: "Ko‘nikma yo‘li", modules: (n: number) => `${n} ta modul`,
    popular: "Ko‘p tugatilgan modullar", catalogue: "Modullar", certificates: "Sertifikatlar", labs: "Laboratoriyalar",
    labTitle: "Haqiqiy terminalda mashq qiling", labLine: "Loglarni o‘qing, konfiguratsiyani tekshiring, bayroqni toping.", labStart: "Labni boshlash", seeAll: "Hammasi"
  },
  ru: {
    title: "Изучайте IT и кибербезопасность на практике", directions: { network: "Сети", security: "Кибербезопасность", cctv: "Видеонаблюдение" }, all: "Все",
    resume: "Продолжить", resumeLine: (p: number) => `готово ${p}%`,
    paths: "Пути", jobRole: "Путь профессии", skill: "Путь навыка", modules: (n: number) => `модулей: ${n}`,
    popular: "Чаще всего завершают", catalogue: "Модули", certificates: "Сертификаты", labs: "Лаборатории",
    labTitle: "Практика в настоящем терминале", labLine: "Читайте журналы, проверяйте конфигурацию, находите флаг.", labStart: "Начать лабораторию", seeAll: "Все"
  },
  en: {
    title: "Learn IT and cybersecurity by doing", directions: { network: "Networking", security: "Cybersecurity", cctv: "Surveillance" }, all: "All",
    resume: "Continue", resumeLine: (p: number) => `${p}% done`,
    paths: "Paths", jobRole: "Career path", skill: "Skill path", modules: (n: number) => `${n} modules`,
    popular: "Most finished modules", catalogue: "Modules", certificates: "Certificates", labs: "Labs",
    labTitle: "Practise in a real terminal", labLine: "Read the logs, check the config, find the flag.", labStart: "Start a lab", seeAll: "See all"
  }
} as const;

export type LearningHomeResume = { slug: string; title: { uz: string; ru: string; en: string }; percent: number } | null;

/**
 * The learning section's home: it shows rather than explains. A signed-in learner gets the module to
 * continue at the top; anyone else a one-line title and three direction chips that filter what follows.
 * Then paths as large cards, the modules people finish most, the four certificates and one live lab card.
 */
export function LearningHome({ resume, popular, popularFromData, certs: allCerts }: { resume: LearningHomeResume; popular: string[]; popularFromData: boolean; certs: RoleCertification[] }) {
  const { locale } = useSitePreferences();
  const { tx, pick } = useLearningText();
  const w = words[locale];
  const catalog = useLearningCatalog();
  const [direction, setDirection] = useState<Direction | null>(null);
  const resumeModule = resume ? catalog.modules.find(module => module.slug === resume.slug) : undefined;

  const inDirection = (category: Category) => !direction || directionCategories[direction].includes(category);
  const moduleCategory = useMemo(() => new Map(catalog.modules.map(module => [module.slug, module.category])), [catalog.modules]);
  const pathCategory = (slug: string, modules: string[]) => {
    const counts = new Map<Category, number>();
    for (const module of modules) { const category = moduleCategory.get(module); if (category) counts.set(category, (counts.get(category) ?? 0) + 1); }
    const top = [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? "networking";
    return getPathArtCategory(slug, top);
  };
  const paths = catalog.paths.map(path => ({ path, category: pathCategory(path.slug, path.modules) })).filter(item => inDirection(item.category));
  const modules = popular.map(slug => catalog.modules.find(module => module.slug === slug)).filter((module): module is NonNullable<typeof module> => Boolean(module) && inDirection(module!.category)).slice(0, 6);
  const certs = allCerts.filter(cert => !direction || certDirection[cert.slug] === direction);

  return <div className="container learn-front">
    {resume && resumeModule
      ? <Link className="learn-front-resume" href={`/learning/${resume.slug}`}>
        <LearningCardArt category={resumeModule.category} slug={resumeModule.slug} title={pick(resumeModule.title)} />
        <span className="learn-front-resume-text">
          <small>{w.resume}</small>
          <strong>{pick(resume.title)}</strong>
          <span className="learn-xp-track" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={resume.percent} aria-label={w.resumeLine(resume.percent)}><span className="learn-xp-fill" style={{ width: `${resume.percent}%` }} /></span>
          <small>{w.resumeLine(resume.percent)}</small>
        </span>
        <span className="button learn-front-resume-button">{w.resume}</span>
      </Link>
      : <header className="learn-front-head">
        <h1 className="learn-front-title">{w.title}</h1>
        <div className="learn-front-chips" role="group" aria-label={w.paths}>
          <button type="button" className="shop-chip" aria-pressed={!direction} onClick={() => setDirection(null)}>{w.all}</button>
          {(Object.keys(directionCategories) as Direction[]).map(key => <button type="button" key={key} className={`shop-chip${direction === key ? " is-active" : ""}`} aria-pressed={direction === key} onClick={() => setDirection(direction === key ? null : key)}>{w.directions[key]}</button>)}
        </div>
      </header>}
    {resume && resumeModule && <h1 className="sr-only">{w.title}</h1>}

    {paths.length > 0 && <section className="learn-front-section" aria-labelledby="lf-paths">
      <div className="learn-front-section-head"><h2 id="lf-paths">{w.paths}</h2><Link className="text-link" href="/learning/paths">{w.seeAll}</Link></div>
      <ul className="learn-today-row">{paths.map(({ path, category }) => <li key={path.slug}>
        <Link className={`learn-today-card is-${category}`} href={`/learning/paths/${path.slug}`}>
          <small>{path.kind === "jobRole" ? w.jobRole : w.skill}</small>
          <strong>{pick(path.title)}</strong>
          <span className="learn-today-for">{pick(path.summary)}</span>
          <span className="learn-today-meta">{w.modules(path.modules.length)} · {pick(path.timeEstimate).split(/:| for /)[0]}</span>
        </Link>
      </li>)}</ul>
    </section>}

    {modules.length > 0 && <section className="learn-front-section" aria-labelledby="lf-modules">
      <div className="learn-front-section-head"><h2 id="lf-modules">{popularFromData ? w.popular : w.catalogue}</h2><Link className="text-link" href="/learning/modules">{w.seeAll}</Link></div>
      <ul className="cab-group learn-front-modules">{modules.map(module => <li key={module.slug}><Link className="cab-group-row" href={`/learning/${module.slug}`}>
        <span className="learn-front-mini"><LearningCardArt category={module.category} slug={module.slug} title={pick(module.title)} /></span>
        <span className="cab-setting-text"><strong>{pick(module.title)}</strong><small>{tx.difficulty[module.difficulty]} · {module.hours} {tx.hours}</small></span>
        <span className="cab-group-chevron" aria-hidden="true"><UiIcon name="chevronRight" size={16} /></span>
      </Link></li>)}</ul>
    </section>}

    {certs.length > 0 && <section className="learn-front-section learn-front-certs" aria-labelledby="lf-certs">
      <div className="learn-front-section-head"><h2 id="lf-certs">{w.certificates}</h2><Link className="text-link" href="/learning/certifications">{w.seeAll}</Link></div>
      <ul className="learn-front-cert-grid">{certs.map(cert => <li key={cert.slug}><Link className="learn-front-cert" href={`/learning/certifications/${cert.slug}`}>
        <CertificateArt slug={cert.slug} acronym={cert.acronym} name={certificateArtName(cert)} theme={cert.art} variant="card" />
        <span><strong>{cert.title[locale]}</strong><small>{cert.role[locale]}</small></span>
      </Link></li>)}</ul>
    </section>}

    <section className="learn-front-section" aria-labelledby="lf-labs">
      <div className="learn-front-section-head"><h2 id="lf-labs">{w.labs}</h2><Link className="text-link" href="/learning/labs">{w.seeAll}</Link></div>
      <div className="learn-front-lab">
        <div className="learn-front-terminal" aria-hidden="true">
          <span>$ grep "Failed password" /var/log/auth.log | wc -l</span>
          <span>1432</span>
          <span>$ awk &apos;{"{print $11}"}&apos; auth.log | sort | uniq -c | sort -nr | head -1</span>
          <span>  1398 10.0.4.17</span>
          <span className="learn-front-caret">$ </span>
        </div>
        <div className="learn-front-lab-text">
          <strong>{w.labTitle}</strong>
          <p>{w.labLine}</p>
          <Link className="button" href="/learning/labs">{w.labStart}</Link>
        </div>
      </div>
    </section>
  </div>;
}
