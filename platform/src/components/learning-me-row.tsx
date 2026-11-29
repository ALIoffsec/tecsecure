"use client";

import Link from "next/link";
import { useSitePreferences } from "./site-preferences";
import { UiIcon } from "./ui-icon";

const words = {
  uz: { resume: "Davom ettirish", mine: "Mening o‘qishim" },
  ru: { resume: "Продолжить", mine: "Моё обучение" },
  en: { resume: "Continue", mine: "My learning" }
} as const;

type Resume = { slug: string; title: Record<"uz" | "ru" | "en", string>; percent: number } | null;

/** On the learning home, one small grouped list for a signed-in learner: where to continue, and the profile. */
export function LearningMeRow({ resume }: { resume: Resume }) {
  const { locale } = useSitePreferences();
  const w = words[locale];
  return <ul className="cab-group learn-me-row">
    {resume && <li><Link className="cab-group-row" href={`/learning/${resume.slug}`}>
      <span className="cab-tone tone-blue" aria-hidden="true"><UiIcon name="book" size={16} /></span>
      <span className="cab-setting-text"><strong>{w.resume}</strong><small>{resume.title[locale]} · {resume.percent}%</small></span>
      <span className="cab-group-chevron" aria-hidden="true"><UiIcon name="chevronRight" size={16} /></span>
    </Link></li>}
    <li><Link className="cab-group-row" href="/portal/learning">
      <span className="cab-tone tone-violet" aria-hidden="true"><UiIcon name="user" size={16} /></span>
      <span className="cab-group-label">{w.mine}</span>
      <span className="cab-group-chevron" aria-hidden="true"><UiIcon name="chevronRight" size={16} /></span>
    </Link></li>
  </ul>;
}
