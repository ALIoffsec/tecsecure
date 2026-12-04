"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useSitePreferences } from "./site-preferences";
import { useLearningCatalog } from "./learning-catalog-context";
import { UiIcon } from "./ui-icon";
import { MediaUploader } from "./media-uploader";
import { mainServices } from "@/lib/home-facts";
import { defaultHomeLayout, type HomeBlockId, type HomeLayout, type Locale, type TextField } from "@/lib/home-layout";

const words = {
  uz: {
    title: "Bosh sahifa bloklari", intro: "Bloklarni yoqing yoki o‘chiring, sudrab yoki ↑↓ bilan tartiblang, matnlarini uch tilda yozing. Bo‘sh qoldirilgan matn o‘rniga standart matn chiqadi.",
    blocks: { banner: "Banner", sections: "Bo‘limlar", services: "Ko‘p so‘raladigan xizmatlar", shop: "Do‘kondan", learning: "Ta’lim", work: "Bajarilgan ishlar", brands: "Brendlar" } as Record<HomeBlockId, string>,
    banner: "Banner rasmi, sarlavhasi va havolasi. Rasm ham, sarlavha ham bo‘sh bo‘lsa, banner ko‘rinmaydi. Chegirma va promokodni faqat haqiqatan bo‘lsa yozing.", bannerTitle: "Banner sarlavhasi", bannerHref: "Havola (/learning yoki https://…)", footerEffect: "Footer effekti", footerEffectNote: "Footer ustidagi suv to‘lqini. O‘chirilsa, effektning belgisi, uslubi va skripti sahifaga umuman yuklanmaydi.",
    fields: { title: "Sarlavha", note: "Izoh", lead: "Matn", primary: "Asosiy tugma", secondary: "Ikkinchi tugma" } as Record<TextField, string>,
    edit: "Tahrirlash", close: "Yopish", up: "Yuqoriga", down: "Pastga", on: "Ko‘rinadi", services: "Ko‘rsatiladigan xizmatlar va tartibi", modules: "Kurslar (bo‘sh bo‘lsa — avtomatik)", paths: "Yo‘llar",
    shopMode: "Mahsulotlar", auto: "Avtomatik (top mahsulotlar)", manual: "Qo‘lda tanlangan", products: "Tanlangan mahsulotlar va tartibi", search: "Qidirish", add: "Qo‘shish", remove: "Olib tashlash",
    brandsNote: "Brendlar ro‘yxati yuqoridagi «Hamkor brendlar» bo‘limida tahrirlanadi.", footer: "Footer matni", tagline: "Footer shiori",
    save: "Saqlash", saving: "Saqlanmoqda…", saved: "Saqlandi. Bosh sahifa yangilandi.", failed: "Saqlab bo‘lmadi.", reset: "Standartga qaytarish", preview: "Jonli ko‘rinish", previewNote: "Saqlangan holat ko‘rsatiladi.", loading: "Yuklanmoqda…"
  },
  ru: {
    title: "Блоки главной страницы", intro: "Включайте и выключайте блоки, меняйте порядок перетаскиванием или ↑↓, пишите тексты на трёх языках. Пустой текст заменяется стандартным.",
    blocks: { banner: "Баннер", sections: "Разделы", services: "Популярные услуги", shop: "Из магазина", learning: "Обучение", work: "Наши работы", brands: "Бренды" } as Record<HomeBlockId, string>,
    banner: "Картинка, заголовок и ссылка баннера. Если пусты и картинка, и заголовок, баннер не показывается. Скидки и промокоды пишите, только если они правда есть.", bannerTitle: "Заголовок баннера", bannerHref: "Ссылка (/learning или https://…)", footerEffect: "Эффект подвала", footerEffectNote: "Водная волна над подвалом. Если выключить, её разметка, стили и скрипт на страницу не загружаются.",
    fields: { title: "Заголовок", note: "Подпись", lead: "Текст", primary: "Главная кнопка", secondary: "Вторая кнопка" } as Record<TextField, string>,
    edit: "Изменить", close: "Закрыть", up: "Выше", down: "Ниже", on: "Показывать", services: "Какие услуги показывать и в каком порядке", modules: "Курсы (пусто — автоматически)", paths: "Пути",
    shopMode: "Товары", auto: "Автоматически (топ товаров)", manual: "Выбранные вручную", products: "Выбранные товары и порядок", search: "Поиск", add: "Добавить", remove: "Убрать",
    brandsNote: "Список брендов редактируется в разделе «Бренды-партнёры» выше.", footer: "Текст подвала", tagline: "Слоган в подвале",
    save: "Сохранить", saving: "Сохраняем…", saved: "Сохранено. Главная обновлена.", failed: "Не удалось сохранить.", reset: "Вернуть стандартные", preview: "Предпросмотр", previewNote: "Показано сохранённое состояние.", loading: "Загрузка…"
  },
  en: {
    title: "Home page blocks", intro: "Switch blocks on or off, reorder them by dragging or with ↑↓, and write their texts in three languages. An empty text shows the built-in one.",
    blocks: { banner: "Banner", sections: "Sections", services: "Popular services", shop: "From the shop", learning: "Learning", work: "Our work", brands: "Brands" } as Record<HomeBlockId, string>,
    banner: "The banner's picture, title and link. With neither a picture nor a title it is not shown. Write a discount or promo code only when it is real.", bannerTitle: "Banner title", bannerHref: "Link (/learning or https://…)", footerEffect: "Footer effect", footerEffectNote: "The water wave above the footer. Switched off, none of its markup, styles or script load on the page.",
    fields: { title: "Title", note: "Note", lead: "Text", primary: "Main button", secondary: "Second button" } as Record<TextField, string>,
    edit: "Edit", close: "Close", up: "Move up", down: "Move down", on: "Shown", services: "Which services show, in what order", modules: "Courses (empty — automatic)", paths: "Paths",
    shopMode: "Products", auto: "Automatic (top products)", manual: "Chosen by hand", products: "Chosen products and their order", search: "Search", add: "Add", remove: "Remove",
    brandsNote: "The brand list is edited in “Partner brands” above.", footer: "Footer text", tagline: "Footer tagline",
    save: "Save", saving: "Saving…", saved: "Saved. The home page is updated.", failed: "Could not save.", reset: "Back to defaults", preview: "Live preview", previewNote: "Shows the saved state.", loading: "Loading…"
  }
} as const;

const blockFields: Record<HomeBlockId, TextField[]> = {
  banner: [], sections: ["title"], services: ["title"], shop: ["title"], learning: ["title"], work: ["title", "note"], brands: []
};

type Option = { id: string; label: string };

function move<T>(list: T[], from: number, to: number): T[] {
  if (to < 0 || to >= list.length || from === to) return list;
  const next = [...list];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}

/** A chosen list with its order (drag on a computer, ↑↓ everywhere) and a search to add more. */
export function OrderedPicker({ label, options, value, onChange }: { label: string; options: Option[]; value: string[]; onChange: (next: string[]) => void }) {
  const { locale } = useSitePreferences();
  const w = words[locale];
  const [query, setQuery] = useState("");
  const drag = useRef<number | null>(null);
  const byId = useMemo(() => new Map(options.map(option => [option.id, option])), [options]);
  const rest = options.filter(option => !value.includes(option.id) && option.label.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase())).slice(0, 12);
  return <fieldset className="hl-picker">
    <legend>{label}</legend>
    {value.length > 0 && <ol className="cab-group hl-chosen">{value.map((id, index) => <li key={id} draggable onDragStart={() => { drag.current = index; }} onDragOver={event => event.preventDefault()} onDrop={() => { if (drag.current !== null) onChange(move(value, drag.current, index)); drag.current = null; }}>
      <div className="cab-group-row is-static hl-row">
        <span className="hl-grip" aria-hidden="true">⋮⋮</span>
        <span className="cab-group-label">{index + 1}. {byId.get(id)?.label ?? id}</span>
        <button type="button" className="hl-icon" aria-label={`${w.up}: ${byId.get(id)?.label ?? id}`} disabled={index === 0} onClick={() => onChange(move(value, index, index - 1))}>↑</button>
        <button type="button" className="hl-icon" aria-label={`${w.down}: ${byId.get(id)?.label ?? id}`} disabled={index === value.length - 1} onClick={() => onChange(move(value, index, index + 1))}>↓</button>
        <button type="button" className="hl-icon" aria-label={`${w.remove}: ${byId.get(id)?.label ?? id}`} onClick={() => onChange(value.filter(item => item !== id))}>×</button>
      </div>
    </li>)}</ol>}
    {options.length > value.length && <>
      <input className="input hl-search" type="search" placeholder={w.search} value={query} onChange={event => setQuery(event.target.value)} />
      <ul className="hl-options">{rest.map(option => <li key={option.id}><button type="button" className="shop-chip" onClick={() => onChange([...value, option.id])}>+ {option.label}</button></li>)}</ul>
    </>}
  </fieldset>;
}

/**
 * The home page block editor: every block with its switch and position, its texts in three languages,
 * and the lists the services, learning and shop blocks show. Saved as one setting; the home page is
 * rebuilt at once and shown below.
 */
export function AdminHomeLayout() {
  const { locale } = useSitePreferences();
  const w = words[locale];
  const catalog = useLearningCatalog();
  const [layout, setLayout] = useState<HomeLayout | null>(null);
  const [products, setProducts] = useState<Option[]>([]);
  const [open, setOpen] = useState<HomeBlockId | null>(null);
  const [lang, setLang] = useState<Locale>(locale);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [previewKey, setPreviewKey] = useState(0);
  const drag = useRef<number | null>(null);

  useEffect(() => {
    let alive = true;
    void fetch("/api/admin/home-layout").then(response => response.json()).then(data => {
      if (!alive) return;
      setLayout(data.layout ?? defaultHomeLayout);
      setProducts((data.products ?? []).map((item: { id: string; name: string }) => ({ id: item.id, label: item.name })));
    }).catch(() => { if (alive) setLayout(defaultHomeLayout); });
    return () => { alive = false; };
  }, []);

  if (!layout) return <section className="panel-card"><h2>{w.title}</h2><p className="muted">{w.loading}</p></section>;

  const update = (next: Partial<HomeLayout>) => { setLayout({ ...layout, ...next }); setMessage(null); };
  const setText = (block: HomeBlockId, field: TextField, value: string) => update({ texts: { ...layout.texts, [block]: { ...layout.texts[block], [field]: { ...layout.texts[block]?.[field], [lang]: value } } } });

  async function save() {
    setBusy(true); setMessage(null);
    const response = await fetch("/api/admin/home-layout", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(layout) }).catch(() => null);
    const data = await response?.json().catch(() => null);
    setBusy(false);
    if (!response?.ok) { setMessage({ ok: false, text: data?.error ?? w.failed }); return; }
    setLayout(data.layout);
    setMessage({ ok: true, text: w.saved });
    setPreviewKey(key => key + 1);
  }

  const serviceOptions: Option[] = mainServices[locale].map(service => ({ id: service.id, label: service.title }));
  const moduleOptions: Option[] = catalog.modules.map(module => ({ id: module.slug, label: module.title[locale] }));
  const pathOptions: Option[] = catalog.paths.map(path => ({ id: path.slug, label: path.title[locale] }));

  return <section className="panel-card admin-home-layout" aria-labelledby="hl-title">
    <h2 id="hl-title">{w.title}</h2>
    <p className="muted">{w.intro}</p>
    <div className="segmented hl-langs" role="group" aria-label="Til">{(["uz", "ru", "en"] as const).map(item => <button type="button" key={item} aria-pressed={lang === item} onClick={() => setLang(item)}>{item.toUpperCase()}</button>)}</div>
    <ol className="cab-group hl-blocks">{layout.blocks.map((block, index) => <li key={block.id} draggable onDragStart={() => { drag.current = index; }} onDragOver={event => event.preventDefault()} onDrop={() => { if (drag.current !== null) update({ blocks: move(layout.blocks, drag.current, index) }); drag.current = null; }}>
      <div className="cab-group-row is-static hl-row">
        <span className="hl-grip" aria-hidden="true">⋮⋮</span>
        <span className="cab-group-label">{w.blocks[block.id]}</span>
        <label className="hl-switch"><span className="sr-only">{w.on}: {w.blocks[block.id]}</span><input className="switch" type="checkbox" role="switch" checked={block.enabled} onChange={event => update({ blocks: layout.blocks.map(item => item.id === block.id ? { ...item, enabled: event.target.checked } : item) })} /></label>
        <button type="button" className="hl-icon" aria-label={`${w.up}: ${w.blocks[block.id]}`} disabled={index === 0} onClick={() => update({ blocks: move(layout.blocks, index, index - 1) })}>↑</button>
        <button type="button" className="hl-icon" aria-label={`${w.down}: ${w.blocks[block.id]}`} disabled={index === layout.blocks.length - 1} onClick={() => update({ blocks: move(layout.blocks, index, index + 1) })}>↓</button>
        <button type="button" className="button secondary small" aria-expanded={open === block.id} onClick={() => setOpen(open === block.id ? null : block.id)}>{open === block.id ? w.close : w.edit}</button>
      </div>
      {open === block.id && <div className="hl-panel">
        {blockFields[block.id].map(field => <label className="field" key={field}><span>{w.fields[field]} · {lang.toUpperCase()}</span>
          {field === "lead" || field === "note"
            ? <textarea maxLength={300} value={layout.texts[block.id]?.[field]?.[lang] ?? ""} onChange={event => setText(block.id, field, event.target.value)} />
            : <input maxLength={300} value={layout.texts[block.id]?.[field]?.[lang] ?? ""} onChange={event => setText(block.id, field, event.target.value)} />}
        </label>)}
        {block.id === "services" && <OrderedPicker label={w.services} options={serviceOptions} value={layout.services} onChange={next => update({ services: next as HomeLayout["services"] })} />}
        {block.id === "learning" && <>
          <OrderedPicker label={w.modules} options={moduleOptions} value={layout.learning.modules} onChange={next => update({ learning: { ...layout.learning, modules: next } })} />
          <OrderedPicker label={w.paths} options={pathOptions} value={layout.learning.paths} onChange={next => update({ learning: { ...layout.learning, paths: next } })} />
        </>}
        {block.id === "shop" && <>
          <div className="segmented" role="group" aria-label={w.shopMode}>
            <button type="button" aria-pressed={layout.shop.mode === "auto"} onClick={() => update({ shop: { ...layout.shop, mode: "auto" } })}>{w.auto}</button>
            <button type="button" aria-pressed={layout.shop.mode === "manual"} onClick={() => update({ shop: { ...layout.shop, mode: "manual" } })}>{w.manual}</button>
          </div>
          {layout.shop.mode === "manual" && <OrderedPicker label={w.products} options={products} value={layout.shop.products} onChange={next => update({ shop: { ...layout.shop, products: next } })} />}
        </>}
        {block.id === "brands" && <p className="small muted">{w.brandsNote}</p>}
        {block.id === "banner" && <>
          <p className="small muted">{w.banner}</p>
          <MediaUploader scope="CONTENT" value={layout.banner.mediaId ? [layout.banner.mediaId] : []} onChange={ids => update({ banner: { ...layout.banner, mediaId: ids[ids.length - 1] ?? "" } })} />
          <label className="field"><span>{w.bannerTitle} · {lang.toUpperCase()}</span><input maxLength={300} value={layout.banner.title[lang] ?? ""} onChange={event => update({ banner: { ...layout.banner, title: { ...layout.banner.title, [lang]: event.target.value } } })} /></label>
          <label className="field"><span>{w.bannerHref}</span><input maxLength={300} value={layout.banner.href} onChange={event => update({ banner: { ...layout.banner, href: event.target.value } })} placeholder="/learning" /></label>
        </>}
      </div>}
    </li>)}</ol>

    <label className="field"><span>{w.tagline} · {lang.toUpperCase()}</span><input maxLength={300} value={layout.footer.tagline[lang] ?? ""} onChange={event => update({ footer: { tagline: { ...layout.footer.tagline, [lang]: event.target.value } } })} /></label>

    <div className="cab-group hl-footer-effect">
      <label className="cab-group-row is-static">
        <span className="cab-setting-text"><strong>{w.footerEffect}</strong><small>{w.footerEffectNote}</small></span>
        <input className="switch" type="checkbox" role="switch" checked={layout.footerEffect} onChange={event => update({ footerEffect: event.target.checked })} />
      </label>
    </div>

    <div className="journey-actions">
      <button type="button" className="button" disabled={busy} onClick={() => void save()}>{busy ? w.saving : w.save}</button>
      <button type="button" className="button secondary" disabled={busy} onClick={() => update({ ...defaultHomeLayout })}>{w.reset}</button>
    </div>
    {message && <p className={`notice ${message.ok ? "success" : "error"}`} role={message.ok ? "status" : "alert"}>{message.text}</p>}

    <details className="hl-preview">
      <summary>{w.preview}</summary>
      <p className="small muted">{w.previewNote}</p>
      <iframe key={previewKey} src="/" title={w.preview} loading="lazy" />
    </details>
  </section>;
}
