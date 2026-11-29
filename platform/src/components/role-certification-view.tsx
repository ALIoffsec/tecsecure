"use client";

import Link from "next/link";
import { useSitePreferences } from "./site-preferences";
import { UiIcon } from "./ui-icon";
import { CertificateArt } from "./certificate-badge";
import { certificateArtName, roleExamOpen, type Locale3, type RoleCertification } from "@/lib/role-certifications";

const words = {
  uz: {
    certified: "Tecsecure Certified", examLabel: "Imtihon, kun", attemptsLabel: "Urinish",
    all: "Sertifikatlar", intro: "To‘rtta rol bo‘yicha amaliy sertifikat. Har biri bir necha kunlik amaliy imtihon va xodim baholaydigan yozma hisobot bilan beriladi.",
    level: "Amaliyotchi", forRole: "Kim uchun", proves: "Nimani isbotlaydi", days: (n: number) => `${n} kunlik amaliy imtihon`, more: "Batafsil",
    requirements: "Talablar", modules: "Modullar", labs: "Laboratoriyalar", done: "tayyor", todo: "qolgan", signIn: "Progressingizni ko‘rish uchun kiring.",
    format: "Imtihon formati", tasks: "Vazifalar", deliverable: "Topshiriladi",
    submit: "Topshirish usuli", steps: ["Talablar tayyor bo‘lgach imtihonni boshlaysiz; muddat shu daqiqadan hisoblanadi.", "Lab muhitida vazifalarni bajarasiz; bayroqlar lab tekshiruvi orqali qabul qilinadi.", "Hisobotni PDF qilib yuklaysiz.", "Xodim hisobotni o‘qib baholaydi: «o‘tdi» yoki «qayta topshirish», izoh bilan.", "Natija bildirishnoma va pochta orqali keladi."],
    pass: "O‘tish mezoni", passText: "Barcha majburiy bayroqlar topilgan va hisobot «o‘tdi» deb baholangan bo‘lishi kerak.",
    attempts: "Urinishlar va qayta topshirish", attemptsText: (n: number) => `Bitta imtihon to‘lovida ${n} ta urinish. «Qayta topshirish» bahosida xodim izohi bo‘yicha hisobotni tuzatib, ikkinchi urinishda topshirasiz.`,
    verify: "Sertifikatni tekshirish", verifyText: "Har sertifikatning noyob ID raqami va ommaviy tekshirish sahifasi bor. Ish beruvchi havola orqali haqiqiyligini ko‘radi.",
    price: "Narx", priceText: "Imtihon narxi TEC’da, imtihon ochilganda shu yerda ko‘rsatiladi.", priceValue: (n: number, a: number) => `${n} TEC — ${a} urinish uchun bitta vaucher`, result: (n: number) => `Natija hisobot topshirilgandan keyin ${n} ish kuni ichida.`,
    faq: "Savollar", faqItems: [
      ["Avvalgi test sertifikatlarim nima bo‘ladi?", "Ular bekor qilinmaydi: «avvalgi dastur» belgisi bilan ro‘yxatda va tekshirish sahifasida ishlashda davom etadi."],
      ["Test savollari qoladimi?", "Ha, ular tayyorgarlik testi — ko‘nikma nishoni sifatida qoladi, lekin sertifikat bermaydi."],
      ["Imtihonni qachon boshlasam bo‘ladi?", "Ro‘yxatdagi barcha modul va laboratoriyalar tugagach."]
    ],
    soon: "Amaliy imtihon tez orada ochiladi", start: "Tayyorlanishni boshlash", begin: "Imtihonni boshlash", previous: "Ko‘nikma nishonlari"
  },
  ru: {
    certified: "Tecsecure Certified", examLabel: "Экзамен, дней", attemptsLabel: "Попытки",
    all: "Сертификаты", intro: "Практические сертификаты по четырём ролям. Каждый выдаётся после многодневного практического экзамена и письменного отчёта, который оценивает сотрудник.",
    level: "Практик", forRole: "Для кого", proves: "Что подтверждает", days: (n: number) => `практический экзамен на ${n} дней`, more: "Подробнее",
    requirements: "Требования", modules: "Модули", labs: "Лаборатории", done: "готово", todo: "осталось", signIn: "Войдите, чтобы видеть свой прогресс.",
    format: "Формат экзамена", tasks: "Задания", deliverable: "Что сдаётся",
    submit: "Как сдавать", steps: ["Когда требования выполнены, вы начинаете экзамен; срок идёт с этой минуты.", "Выполняете задания в лаборатории; флаги принимает проверка лаборатории.", "Загружаете отчёт в PDF.", "Сотрудник читает и оценивает отчёт: «сдано» или «пересдача», с комментарием.", "Результат приходит в уведомлениях и на почту."],
    pass: "Критерий сдачи", passText: "Найдены все обязательные флаги, и отчёт оценён как «сдано».",
    attempts: "Попытки и пересдача", attemptsText: (n: number) => `Одна оплата экзамена даёт ${n} попытки. При оценке «пересдача» вы исправляете отчёт по комментарию и сдаёте во второй попытке.`,
    verify: "Проверка сертификата", verifyText: "У каждого сертификата уникальный ID и публичная страница проверки. Работодатель видит подлинность по ссылке.",
    price: "Цена", priceText: "Цена экзамена в TEC будет указана здесь, когда экзамен откроется.", priceValue: (n: number, a: number) => `${n} TEC — один ваучер на попытки: ${a}`, result: (n: number) => `Результат — в течение ${n} рабочих дней после сдачи отчёта.`,
    faq: "Вопросы", faqItems: [
      ["Что будет с моими прежними тестовыми сертификатами?", "Они не отменяются: остаются в списке и на странице проверки с пометкой «прежняя программа»."],
      ["Тестовые вопросы останутся?", "Да, как подготовительный тест — значок навыка, но сертификат они не дают."],
      ["Когда можно начать экзамен?", "Когда пройдены все модули и лаборатории из списка."]
    ],
    soon: "Практический экзамен скоро откроется", start: "Начать подготовку", begin: "Начать экзамен", previous: "Значки навыков"
  },
  en: {
    certified: "Tecsecure Certified", examLabel: "Exam, days", attemptsLabel: "Attempts",
    all: "Certificates", intro: "Practical certificates for four roles. Each is earned with a multi-day hands-on exam and a written report graded by staff.",
    level: "Practitioner", forRole: "For", proves: "What it proves", days: (n: number) => `${n}-day hands-on exam`, more: "Details",
    requirements: "Requirements", modules: "Modules", labs: "Labs", done: "done", todo: "to do", signIn: "Sign in to see your progress.",
    format: "Exam format", tasks: "Tasks", deliverable: "You hand in",
    submit: "How to take it", steps: ["Once the requirements are done you start the exam; the time runs from that minute.", "You work through the tasks in the lab; flags are accepted by the lab checker.", "You upload your report as a PDF.", "Staff read and grade the report: “passed” or “resubmit”, with comments.", "The result arrives in notifications and by email."],
    pass: "To pass", passText: "Every required flag is found and the report is graded “passed”.",
    attempts: "Attempts and retakes", attemptsText: (n: number) => `One exam payment gives ${n} attempts. On “resubmit” you fix the report from the comments and hand it in on the second attempt.`,
    verify: "Verifying a certificate", verifyText: "Every certificate has a unique ID and a public verification page. An employer sees that it is genuine from the link.",
    price: "Price", priceText: "The exam price in TEC is shown here once the exam opens.", priceValue: (n: number, a: number) => `${n} TEC — one voucher for ${a} attempts`, result: (n: number) => `The result comes within ${n} working days of handing in the report.`,
    faq: "Questions", faqItems: [
      ["What happens to my earlier test certificates?", "They are not cancelled: they stay in the list and on the verification page, marked “previous programme”."],
      ["Do the test questions stay?", "Yes, as a preparation test — a skill badge, but they give no certificate."],
      ["When can I start the exam?", "When every module and lab on the list is done."]
    ],
    soon: "The hands-on exam opens soon", start: "Start preparing", begin: "Start the exam", previous: "Skill badges"
  }
} as const;

/** The role certificates as cards, for the certificates page. */
export function RoleCertificationsGrid({ certs }: { certs: RoleCertification[] }) {
  const { locale } = useSitePreferences();
  const w = words[locale];
  return <section className="learn-block role-certs" aria-labelledby="role-certs-title">
    <h1 className="page-title" id="role-certs-title">{w.all}</h1>
    <p className="page-intro">{w.intro}</p>
    <ul className="role-cert-grid">{certs.map(cert => <li key={cert.slug}>
      <Link className="role-cert-card" href={`/learning/certifications/${cert.slug}`}>
        <CertificateArt slug={cert.slug} acronym={cert.acronym} name={certificateArtName(cert)} theme={cert.art} variant="card" certified={w.certified} />
        <strong>{cert.title[locale]}</strong>
        <small>{w.forRole}: {cert.role[locale]}</small>
        <small>{w.days(cert.exam.days)}</small>
        <span className="role-cert-more">{w.more}<UiIcon name="chevronRight" size={16} /></span>
      </Link>
    </li>)}</ul>
    <h2 className="role-certs-previous">{w.previous}</h2>
  </section>;
}

type Item = { slug: string; title: string | Locale3; done: boolean };

/** One certificate's own page: who it is for, what it proves, requirements with progress, the exam and FAQ. */
export function RoleCertificationView({ cert, modules, labs, signedIn }: { cert: RoleCertification; modules: Item[]; labs: Item[]; signedIn: boolean }) {
  const { locale } = useSitePreferences();
  const w = words[locale];
  const pick = (value: Locale3) => value[locale];
  const open = roleExamOpen(cert);
  const ready = modules.every(item => item.done) && labs.every(item => item.done);
  const firstOpen = modules.find(item => !item.done);
  const list = (items: Item[], base: string) => <ul className="cab-group">{items.map(item => <li key={item.slug}><Link className="cab-group-row" href={`${base}/${item.slug}`}>
    <span className={`cab-tone tone-${item.done ? "green" : "grey"}`} aria-hidden="true"><UiIcon name={item.done ? "check" : "book"} size={16} /></span>
    <span className="cab-setting-text"><strong>{typeof item.title === "string" ? item.title : item.title[locale]}</strong>{signedIn && <small>{item.done ? w.done : w.todo}</small>}</span>
    <span className="cab-group-chevron" aria-hidden="true"><UiIcon name="chevronRight" size={16} /></span>
  </Link></li>)}</ul>;
  return <article className="role-cert-page">
    <CertificateArt slug={cert.slug} acronym={cert.acronym} name={certificateArtName(cert)} theme={cert.art} variant="hero" certified={w.certified} className="role-cert-art"
      stats={[{ label: w.modules, value: String(modules.length) }, { label: w.labs, value: String(labs.length) }, { label: w.examLabel, value: String(cert.exam.days) }, { label: w.attemptsLabel, value: String(cert.attempts) }]} />
    <header className="role-cert-hero">
      <div>
        <h1 className="page-title">{pick(cert.title)}</h1>
        <p className="page-intro">{w.forRole}: {pick(cert.role)} · {w.days(cert.exam.days)}</p>
        <p>{pick(cert.description)}</p>
        <div className="journey-actions">
          {open && ready
            ? <Link className="button" href={`/learning/certifications/${cert.slug}/exam`}>{w.begin}</Link>
            : <Link className="button" href={firstOpen ? `/learning/${firstOpen.slug}` : "/learning/modules"}>{w.start}</Link>}
          {open && signedIn && !ready && <Link className="button secondary" href={`/learning/certifications/${cert.slug}/exam`}>{w.begin}</Link>}
          {!open && <span className="muted">{w.soon}</span>}
        </div>
      </div>
    </header>

    <section className="panel-card" aria-labelledby="rc-proves"><h2 id="rc-proves">{w.proves}</h2><ul>{cert.proves.map(item => <li key={item.en}>{pick(item)}</li>)}</ul></section>

    <section className="cab-settings-section" aria-labelledby="rc-req">
      <h2 id="rc-req">{w.requirements}</h2>
      {!signedIn && <p>{w.signIn}</p>}
      <h3 className="role-cert-sub">{w.modules}</h3>{list(modules, "/learning")}
      <h3 className="role-cert-sub">{w.labs}</h3>{list(labs, "/learning/labs")}
    </section>

    <section className="panel-card" aria-labelledby="rc-format">
      <h2 id="rc-format">{w.format}</h2>
      <dl className="role-cert-facts">
        <div><dt>{w.tasks}</dt><dd>{pick(cert.exam.tasks)}</dd></div>
        <div><dt>{w.deliverable}</dt><dd>{pick(cert.exam.deliverable)}</dd></div>
      </dl>
    </section>

    <section className="panel-card" aria-labelledby="rc-submit"><h2 id="rc-submit">{w.submit}</h2><ol>{w.steps.map(step => <li key={step}>{step}</li>)}</ol>{cert.resultDays !== null && <p className="muted">{w.result(cert.resultDays)}</p>}</section>
    <section className="panel-card" aria-labelledby="rc-pass"><h2 id="rc-pass">{w.pass}</h2><p>{pick(cert.passCriteria)}</p></section>
    <section className="panel-card" aria-labelledby="rc-attempts"><h2 id="rc-attempts">{w.attempts}</h2><p>{w.attemptsText(cert.attempts)}</p></section>
    <section className="panel-card" aria-labelledby="rc-verify"><h2 id="rc-verify">{w.verify}</h2><p>{w.verifyText}</p></section>
    <section className="panel-card" aria-labelledby="rc-price"><h2 id="rc-price">{w.price}</h2><p>{cert.priceTec !== null ? w.priceValue(cert.priceTec, cert.attempts) : w.priceText}</p></section>
    {cert.faq.length > 0 && <section className="panel-card" aria-labelledby="rc-faq"><h2 id="rc-faq">{w.faq}</h2>{cert.faq.map(item => <details key={item.q.en}><summary>{pick(item.q)}</summary><p>{pick(item.a)}</p></details>)}</section>}
  </article>;
}
