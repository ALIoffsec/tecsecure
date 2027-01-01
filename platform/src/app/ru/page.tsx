import Link from "next/link";
import { SeoLocale } from "@/components/growth-pages";
import { SEO_RU_BASE, seoPagesRu } from "@/lib/seo-pages";
import { telHref } from "@/lib/site-contact";
import { siteContact } from "@/lib/site-contact-server";
import { pageMetadata } from "@/lib/structured-data";

export const dynamic = "force-dynamic";

export const metadata = pageMetadata({
  path: "/ru",
  title: "Видеонаблюдение, сети и IT-безопасность в Ташкенте | Tecsecure",
  description: "Установка видеонаблюдения, СКУД и домофонов, локальные сети и Wi-Fi, аудит кибербезопасности и IT-поддержка компаний в Ташкенте.",
  absoluteTitle: true
});

/** The entry to the Russian service pages: the rest of the site switches language in the browser, which search engines do not see. */
export default async function RussianHomePage() {
  const { phone } = await siteContact();
  return <article className="container page-shell seo-landing" lang="ru">
    <SeoLocale language="ru" />
    <span className="eyebrow">Tecsecure</span>
    <h1 className="page-title">Видеонаблюдение, сети и IT-безопасность в Ташкенте</h1>
    <p className="page-intro">Осматриваем объект, даём письменное предложение, устанавливаем и настраиваем. Оборудование можно выбрать здесь же, в магазине.</p>
    <div className="hero-actions">
      <Link className="button" href="/request-service">Оставить заявку</Link>
      <a className="button secondary" href={telHref(phone)}>{phone}</a>
    </div>
    <div className="seo-grid">
      {seoPagesRu.map(page => <section className="panel-card" key={page.slug}>
        <h2><Link href={`${SEO_RU_BASE}/${page.slug}`}>{page.serviceName}</Link></h2>
        <p>{page.description}</p>
      </section>)}
    </div>
    <nav className="seo-others" aria-label="Разделы">
      <Link className="shop-chip" href="/products">Магазин оборудования</Link>
      <Link className="shop-chip" href="/services">Все услуги</Link>
      <Link className="shop-chip" href="/contact">Контакты</Link>
    </nav>
  </article>;
}
