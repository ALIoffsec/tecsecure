"use client";

import Link from "next/link";
import { useSitePreferences } from "./site-preferences";
import { UiIcon, type IconName } from "./ui-icon";
import { ActivityBars } from "./activity-bars";
import { SkillRadar } from "./skill-radar";
import { formatDate, formatNumber } from "@/lib/format";
import { LEVEL_NAMES, WEEKLY_GOAL_XP } from "@/lib/learning-xp";
import type { MyLearningData } from "@/lib/learning-profile-server";

const words = {
  uz: {
    title: "Mening o‘qishim", stage: (n: number) => `${n}-bosqich`, toNext: (n: number) => `keyingi darajaga ${n} XP`, goal: "Haftalik maqsad", streak: "Ketma-ket hafta", weeks: (n: number) => `${n} hafta`,
    skills: "Ko‘nikmalar", skillsDesc: "Har yo‘nalishda olingan XP mumkin bo‘lgan XP ga nisbatan, 0–100", skillsEmpty: "Birinchi modulni tugating — ko‘nikmalaringiz shu yerda chiziladi.", skillsAction: "Modullar",
    modules: "Modullar", paths: "Yo‘llar", certificates: "Sertifikatlar", labs: "Laboratoriyalar", pickPath: "Yo‘l tanlang", certs: (n: number) => `${n} ta`, firstExam: "Birinchi imtihon", ofDone: (a: number, b: number) => `${a} / ${b}`,
    resume: "Davom ettirish", lesson: (n: number, title: string) => `${n}-dars: ${title}`, finished: "Modul tugatildi — keyingisini tanlang", resumeEmpty: "Hali dars boshlanmagan.", start: "Birinchi modul",
    xp: "XP (12 hafta)", xpSummary: (avg: number, total: number) => `O‘rtacha ${avg} XP/hafta · jami ${total} XP`, weekOf: "hafta",
    axes: { net: "Tarmoq", sys: "Linux", win: "Windows/AD", sec: "Veb", soc: "SOC", iot: "CCTV/IoT" } as Record<string, string>,
    going: "Davom etayotgan modullar", goingEmpty: "Hali modul boshlanmagan — birinchisini tanlang", nextLesson: (n: number) => `${n}-darsdan davom`,
    finishedTitle: "Tugatilgan modullar", finishedEmpty: "Birinchi tugatilgan modul shu yerda turadi", pathsTitle: "Yo‘llar", pathsEmpty: "Yo‘l tanlang — modullar tartib bilan beriladi",
    practiceTitle: "Lab natijalari", labsLine: (a: number, b: number) => `${a} / ${b} laboratoriya tugatilgan`, tasksLine: (n: number) => `${n} ta topshiriq yechilgan`, practiceEmpty: "Birinchi laboratoriyani boshlang"
  },
  ru: {
    title: "Моё обучение", stage: (n: number) => `${n}-й этап`, toNext: (n: number) => `до следующего уровня ${n} XP`, goal: "Цель недели", streak: "Недель подряд", weeks: (n: number) => `${n} нед.`,
    skills: "Навыки", skillsDesc: "Набранный XP к возможному XP по каждому направлению, 0–100", skillsEmpty: "Завершите первый модуль — навыки появятся здесь.", skillsAction: "Модули",
    modules: "Модули", paths: "Пути", certificates: "Сертификаты", labs: "Лаборатории", pickPath: "Выберите путь", certs: (n: number) => `${n} шт.`, firstExam: "Первый экзамен", ofDone: (a: number, b: number) => `${a} / ${b}`,
    resume: "Продолжить", lesson: (n: number, title: string) => `Урок ${n}: ${title}`, finished: "Модуль пройден — выберите следующий", resumeEmpty: "Уроки ещё не начаты.", start: "Первый модуль",
    xp: "XP (12 недель)", xpSummary: (avg: number, total: number) => `В среднем ${avg} XP/нед. · всего ${total} XP`, weekOf: "неделя",
    axes: { net: "Сети", sys: "Linux", win: "Windows/AD", sec: "Веб", soc: "SOC", iot: "CCTV/IoT" } as Record<string, string>,
    going: "Модули в процессе", goingEmpty: "Модули ещё не начаты — выберите первый", nextLesson: (n: number) => `продолжить с урока ${n}`,
    finishedTitle: "Завершённые модули", finishedEmpty: "Здесь появится первый завершённый модуль", pathsTitle: "Пути", pathsEmpty: "Выберите путь — модули пойдут по порядку",
    practiceTitle: "Результаты лабораторий", labsLine: (a: number, b: number) => `завершено лабораторий: ${a} из ${b}`, tasksLine: (n: number) => `решено заданий: ${n}`, practiceEmpty: "Начните первую лабораторию"
  },
  en: {
    title: "My learning", stage: (n: number) => `stage ${n}`, toNext: (n: number) => `${n} XP to the next level`, goal: "Weekly goal", streak: "Weeks in a row", weeks: (n: number) => `${n} week${n === 1 ? "" : "s"}`,
    skills: "Skills", skillsDesc: "XP earned over XP possible in each area, 0–100", skillsEmpty: "Finish your first module — your skills will be drawn here.", skillsAction: "Modules",
    modules: "Modules", paths: "Paths", certificates: "Certificates", labs: "Labs", pickPath: "Pick a path", certs: (n: number) => `${n}`, firstExam: "First exam", ofDone: (a: number, b: number) => `${a} / ${b}`,
    resume: "Continue", lesson: (n: number, title: string) => `Lesson ${n}: ${title}`, finished: "Module finished — pick the next one", resumeEmpty: "No lesson started yet.", start: "First module",
    xp: "XP (12 weeks)", xpSummary: (avg: number, total: number) => `Average ${avg} XP/week · ${total} XP in total`, weekOf: "week of",
    axes: { net: "Network", sys: "Linux", win: "Windows/AD", sec: "Web", soc: "SOC", iot: "CCTV/IoT" } as Record<string, string>,
    going: "Modules in progress", goingEmpty: "No module started yet — pick the first one", nextLesson: (n: number) => `continue from lesson ${n}`,
    finishedTitle: "Finished modules", finishedEmpty: "Your first finished module will sit here", pathsTitle: "Paths", pathsEmpty: "Pick a path — modules come in order",
    practiceTitle: "Lab results", labsLine: (a: number, b: number) => `${a} of ${b} labs finished`, tasksLine: (n: number) => `${n} tasks solved`, practiceEmpty: "Start your first lab"
  }
} as const;

/**
 * The learner's profile inside the cabinet (/portal/learning): the level card with the weekly goal and
 * streak, skills, modules under way and finished, paths, lab results and XP by week. Every empty list
 * shows one suggestion row instead.
 */
export function MyLearning({ data }: { data: MyLearningData }) {
  const { locale } = useSitePreferences();
  const w = words[locale];
  const level = data.level;
  const levelName = LEVEL_NAMES[locale][level.nameIndex];
  const axes = data.skills.map(skill => ({ label: w.axes[skill.key] ?? skill.key, score: skill.score }));
  const anySkill = axes.some(axis => axis.score > 0);
  const total = data.weeks.reduce((sum, week) => sum + week.xp, 0);
  const average = Math.round(total / Math.max(1, data.weeks.length));
  const pick = (value: Record<"uz" | "ru" | "en", string>) => value[locale];
  const rows = (items: { key: string; href: string; title: string; line: string; tone: string; icon: IconName }[], empty: { href: string; title: string }) =>
    <ul className="cab-group">{items.length
      ? items.map(item => <li key={item.key}><Link className="cab-group-row" href={item.href}>
        <span className={`cab-tone tone-${item.tone}`} aria-hidden="true"><UiIcon name={item.icon} size={16} /></span>
        <span className="cab-setting-text"><strong>{item.title}</strong><small>{item.line}</small></span>
        <span className="cab-group-chevron" aria-hidden="true"><UiIcon name="chevronRight" size={16} /></span>
      </Link></li>)
      : <li><Link className="cab-group-row" href={empty.href}><span className="cab-group-label">{empty.title}</span><span className="cab-group-chevron" aria-hidden="true"><UiIcon name="chevronRight" size={16} /></span></Link></li>}
    </ul>;
  const section = (key: string, title: string, body: React.ReactNode, area: string) => <section className={`lp-card lp-${area}`} aria-labelledby={`lp-${key}`}><h2 id={`lp-${key}`}>{title}</h2>{body}</section>;
  return <div className="lp-page">
    <h1 className="cab-title" tabIndex={-1}>{w.title}</h1>
    <div className="lp-grid">
      <div className="lp-col lp-col-main">
      <section className="lp-card lp-level learn-level-card" aria-label={`${levelName} · ${w.stage(level.stage)}`}>
        <div className="learn-level-top">
          <span className="learn-level-ring" aria-hidden="true"><small>Lvl</small><strong>{level.level}</strong></span>
          <span className="learn-level-text">
            <strong>{levelName} · {w.stage(level.stage)}</strong>
            <span className="learn-xp-track" role="progressbar" aria-valuemin={level.floor} aria-valuemax={level.ceil} aria-valuenow={data.xp} aria-label="XP"><span className="learn-xp-fill" style={{ width: `${level.percent}%` }} /></span>
            <small>{formatNumber(data.xp, 0)} / {formatNumber(level.ceil, 0)} XP · {w.toNext(level.toNext)}</small>
          </span>
        </div>
      </section>
      {section("going", w.going, rows(data.inProgress.map(item => ({ key: item.slug, href: `/learning/${item.slug}`, title: pick(item.title), line: `${item.percent}%${item.lesson ? ` · ${w.nextLesson(item.lesson)}` : ""}`, tone: "blue", icon: "book" })), { href: "/learning/modules", title: w.goingEmpty }), "going")}
      {section("finished", w.finishedTitle, rows(data.completed.map(item => ({ key: item.slug, href: `/learning/${item.slug}`, title: pick(item.title), line: formatDate(item.completedAt), tone: "green", icon: "check" })), { href: "/learning/modules", title: w.finishedEmpty }), "finished")}
      {section("paths", w.pathsTitle, rows(data.paths.map(item => ({ key: item.slug, href: `/learning/paths/${item.slug}`, title: pick(item.title), line: `${item.percent}%`, tone: "violet", icon: "network" })), { href: "/learning/paths", title: w.pathsEmpty }), "paths")}
      </div>
      <div className="lp-col lp-col-side">
      {section("skills", w.skills, anySkill
        ? <SkillRadar axes={axes} title={w.skills} description={w.skillsDesc} />
        : <p className="lp-empty">{w.skillsEmpty} <Link className="text-link" href="/learning/modules">{w.skillsAction}</Link></p>, "skills")}
      {section("goal", w.goal, <div className="learn-level-stats">
        <p><small>{w.goal}</small><strong>{data.weekXp} / {WEEKLY_GOAL_XP} XP</strong></p>
        <p><small>{w.streak}</small><strong>{w.weeks(data.streak)}</strong></p>
      </div>, "goal")}
      {section("practice", w.practiceTitle, rows(data.practice.labsDone || data.practice.tasksSolved
        ? [{ key: "labs", href: "/learning/labs", title: w.labsLine(data.practice.labsDone, data.practice.labsTotal), line: w.tasksLine(data.practice.tasksSolved), tone: "orange", icon: "toolbox" as IconName }]
        : [], { href: "/learning/labs", title: w.practiceEmpty }), "practice")}
      {section("xp", w.xp, <>
        <ActivityBars label={w.xp} unit="XP" bars={data.weeks.map(week => ({ key: week.start, short: formatDate(week.start).slice(0, 5), long: `${w.weekOf} ${formatDate(week.start)}`, value: week.xp }))} />
        <p className="small muted">{w.xpSummary(average, total)}</p>
      </>, "xp")}
      </div>
    </div>
  </div>;
}
