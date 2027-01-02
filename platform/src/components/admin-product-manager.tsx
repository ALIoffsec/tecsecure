"use client";

import Link from "next/link";
import { FormEvent, useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { MediaUploader } from "@/components/media-uploader";
import { ProductVisual } from "@/components/product-visual";
import { SiteDialog } from "@/components/site-dialog";
import { useSitePreferences } from "@/components/site-preferences";
import { ToastMessage } from "@/components/toast-provider";
import { supportedCurrencies } from "@/lib/currency";
import { formatMinor, minorToMajorInput, parseMajorPrice } from "@/lib/format";
import type { Locale } from "@/lib/messages";
import { formatProductDetails, parseProductDetails } from "@/lib/product-details";
import { STOCK_STATUSES, type StockStatus } from "@/lib/product-stock";
import { REVIEW_FILTERS, needsCheck, reviewChips, type ProductReview, type ReviewTone } from "@/lib/product-review";

export type AdminProduct = {
  id: string; name: string; slug: string; sku: string | null; brand: string | null; model: string | null;
  categoryId: string | null; category: { name: string; slug: string } | null;
  specifications: unknown; compatibility: unknown; warrantyDescription: string | null;
  status: string; priceMinor: number | null; currency: string; stockStatus: string; description: string; media: unknown; translations?: unknown;
  /** Set for a shop's listing: it goes on and off the site by moderation and the seller, not from here. */
  shop?: { name: string; slug: string } | null;
  /** Staff-only marks from the admin API; never on a public page. */
  review?: ProductReview | null;
};
export type AdminCategory = { id: string; name: string; _count: { products: number } };

const copy = {
  uz: {
    reviewLegend: "Belgilar", reviewAll: "Barcha belgilar", markChecked: "Tekshirildi", markCheckedHint: "Ma’lumotni rasmiy manba bilan solishtirdingizmi? Belgi yashil «Xodim tekshirgan» bo‘ladi.",
    chip_noPhoto: "Rasm yo‘q", chip_noPrice: "Narx yo‘q", chip_conflict: "Rasmiy ma’lumotdan farq", chip_noSpecs: "Xususiyat yo‘q", chip_noCategory: "Kategoriya yo‘q", chip_noTranslation: "Tarjima yo‘q",
    chip_discontinued: "Ta’minotchida yo‘q", chip_supplierOnly: "Faqat ta’minotchi ma’lumoti", chip_verified: "Rasmiy manba bilan tekshirilgan", chip_staffChecked: "Xodim tekshirgan",
    filter_conflict: "Rasmiy ma’lumotdan farqlilar", filter_supplier: "Faqat ta’minotchi ma’lumoti", filter_verified: "Rasmiy tekshirilganlar", filter_staff: "Xodim tekshirganlar", filter_discontinued: "Ta’minotchida yo‘qlar",
    add: "Mahsulot qo‘shish", search: "Nomi, brend, model yoki SKU", allStatus: "Barcha holatlar", allCategories: "Barcha kategoriyalar", attention: "Faqat to‘ldirilmaganlar",
    PUBLISHED: "Saytda", DRAFT: "Qoralama", ARCHIVED: "Arxivda", IN_STOCK: "Omborda bor", OUT_OF_STOCK: "Omborda yo‘q", ON_REQUEST: "Buyurtma asosida", UNKNOWN: "Noma’lum",
    stockYes: "Bor", stockOrder: "Buyurtmaga", stockNo: "Yo‘q", allStock: "Ombor: barchasi", stockHint: "Ombor holatini shu yerda bosing, darhol saqlanadi.", pick: "Tanlash", pickPage: "Sahifadagilarni tanlash", pickAll: "Filtrdagi hammasini tanlash", picked: "ta tanlandi", unpick: "Tanlovni bekor qilish", confirmBulk: "ta mahsulotning ombor holati o‘zgaradi:", changed: "ta mahsulot o‘zgardi", unchanged: "Bu mahsulotlar allaqachon shu holatda.",
    noPhoto: "Rasm yo‘q", noPrice: "Narx yo‘q", noSpecs: "Xususiyat yo‘q", noCategory: "Kategoriya yo‘q", noResults: "Mos mahsulot topilmadi.", empty: "Hali mahsulot qo‘shilmagan.",
    edit: "Tahrirlash", view: "Saytda ko‘rish", archive: "Arxivlash", restore: "Qoralamaga qaytarish", publish: "Nashr qilish", unpublish: "Saytdan olish", seller: "Do‘kon", sellerHint: "Do‘kon mahsuloti: saytga chiqishini moderatsiya va sotuvchi boshqaradi.", confirmArchive: "Arxivlansinmi",
    name: "Nomi", sku: "SKU (ixtiyoriy)", brand: "Brend", model: "Model", category: "Kategoriya", noneCategory: "Kategoriya tanlanmagan", description: "Tavsif",
    specs: "Xususiyatlar", specsHint: "Har qatorda «Nomi: qiymati». Birinchi 3 tasi kartochkada ko‘rinadi.", compat: "Moslik (ixtiyoriy)", compatHint: "Har bir platforma alohida qatorda.",
    warranty: "Kafolat", price: "Narx", priceHint: "Oddiy summa, masalan 1 250 000. Bo‘sh qolsa, saytda «Narx so‘rov bo‘yicha» ko‘rinadi.", currency: "Valyuta", stock: "Ombor holati", status: "Nashr holati",
    photos: "Rasmlar", photoHint: "Birinchi rasm kartochkada ko‘rinadi. Eng yaxshisi: oq fon, kamida 1000 px, mahsulot kadrni to‘ldirgan.",
    save: "Saqlash", saving: "Saqlanmoqda…", cancel: "Bekor qilish", saved: "Saqlandi", invalidPrice: "Narxni to‘g‘ri kiriting, masalan 1250000 yoki 19.99.", publishWarning: "Diqqat: nashr qilinayotgan mahsulotda quyidagilar yo‘q:",
    languages: "Boshqa tillar", languagesHint: "Yuqoridagi matn o‘zbekcha. Bo‘sh qolgan maydon o‘zbekcha ko‘rinadi.", prev: "Oldingi", next: "Keyingi", loading: "Yuklanmoqda…", categories: "Kategoriyalar", newCategory: "Yangi kategoriya nomi", addCategory: "Qo‘shish", rename: "Saqlash", remove: "O‘chirish", confirmRemove: "O‘chirilsinmi", failed: "So‘rov bajarilmadi."
  },
  ru: {
    reviewLegend: "Метки", reviewAll: "Все метки", markChecked: "Проверено", markCheckedHint: "Сверили данные с официальным источником? Метка станет зелёной «Проверено сотрудником».",
    chip_noPhoto: "Нет фото", chip_noPrice: "Нет цены", chip_conflict: "Расходится с официальными данными", chip_noSpecs: "Нет характеристик", chip_noCategory: "Нет категории", chip_noTranslation: "Нет перевода",
    chip_discontinued: "Нет у поставщика", chip_supplierOnly: "Только данные поставщика", chip_verified: "Сверено с официальным источником", chip_staffChecked: "Проверено сотрудником",
    filter_conflict: "Расходятся с официальными", filter_supplier: "Только данные поставщика", filter_verified: "Сверенные официально", filter_staff: "Проверенные сотрудником", filter_discontinued: "Нет у поставщика",
    add: "Добавить товар", search: "Название, бренд, модель или SKU", allStatus: "Все статусы", allCategories: "Все категории", attention: "Только незаполненные",
    PUBLISHED: "На сайте", DRAFT: "Черновик", ARCHIVED: "В архиве", IN_STOCK: "В наличии", OUT_OF_STOCK: "Нет в наличии", ON_REQUEST: "Под заказ", UNKNOWN: "Неизвестно",
    stockYes: "Есть", stockOrder: "Под заказ", stockNo: "Нет", allStock: "Наличие: все", stockHint: "Нажмите наличие прямо здесь, оно сохранится сразу.", pick: "Выбрать", pickPage: "Выбрать на странице", pickAll: "Выбрать все по фильтру", picked: "выбрано", unpick: "Снять выбор", confirmBulk: "товаров сменят наличие:", changed: "товаров изменено", unchanged: "У этих товаров уже такое наличие.",
    noPhoto: "Нет фото", noPrice: "Нет цены", noSpecs: "Нет характеристик", noCategory: "Нет категории", noResults: "Подходящих товаров нет.", empty: "Товары ещё не добавлены.",
    edit: "Изменить", view: "На сайте", archive: "В архив", restore: "Вернуть в черновик", publish: "Опубликовать", unpublish: "Снять с сайта", seller: "Магазин", sellerHint: "Товар магазина: публикацией управляют модерация и продавец.", confirmArchive: "Отправить в архив",
    name: "Название", sku: "SKU (необязательно)", brand: "Бренд", model: "Модель", category: "Категория", noneCategory: "Без категории", description: "Описание",
    specs: "Характеристики", specsHint: "В каждой строке «Название: значение». Первые 3 видны на карточке.", compat: "Совместимость (необязательно)", compatHint: "Каждая платформа с новой строки.",
    warranty: "Гарантия", price: "Цена", priceHint: "Обычная сумма, например 1 250 000. Если пусто, на сайте будет «Цена по запросу».", currency: "Валюта", stock: "Наличие", status: "Статус публикации",
    photos: "Фотографии", photoHint: "Первое фото видно на карточке. Лучше всего: белый фон, от 1000 px, товар заполняет кадр.",
    save: "Сохранить", saving: "Сохранение…", cancel: "Отмена", saved: "Сохранено", invalidPrice: "Укажите цену правильно, например 1250000 или 19.99.", publishWarning: "Внимание: у публикуемого товара нет:",
    languages: "Другие языки", languagesHint: "Текст выше на узбекском. Пустое поле покажется на узбекском.", prev: "Назад", next: "Далее", loading: "Загрузка…", categories: "Категории", newCategory: "Название новой категории", addCategory: "Добавить", rename: "Сохранить", remove: "Удалить", confirmRemove: "Удалить", failed: "Запрос не выполнен."
  },
  en: {
    reviewLegend: "Marks", reviewAll: "All marks", markChecked: "Checked", markCheckedHint: "Compared the data with an official source? The mark turns green: “Checked by staff”.",
    chip_noPhoto: "No photo", chip_noPrice: "No price", chip_conflict: "Differs from official data", chip_noSpecs: "No specs", chip_noCategory: "No category", chip_noTranslation: "No translation",
    chip_discontinued: "Supplier dropped it", chip_supplierOnly: "Supplier data only", chip_verified: "Checked against official source", chip_staffChecked: "Checked by staff",
    filter_conflict: "Differ from official data", filter_supplier: "Supplier data only", filter_verified: "Officially checked", filter_staff: "Checked by staff", filter_discontinued: "Dropped by supplier",
    add: "Add product", search: "Name, brand, model or SKU", allStatus: "All statuses", allCategories: "All categories", attention: "Incomplete only",
    PUBLISHED: "Live", DRAFT: "Draft", ARCHIVED: "Archived", IN_STOCK: "In stock", OUT_OF_STOCK: "Out of stock", ON_REQUEST: "On request", UNKNOWN: "Unknown",
    stockYes: "In stock", stockOrder: "On request", stockNo: "Out", allStock: "Stock: all", stockHint: "Press a stock state right here; it saves at once.", pick: "Select", pickPage: "Select this page", pickAll: "Select all in the filter", picked: "selected", unpick: "Clear selection", confirmBulk: "products will change stock to:", changed: "products changed", unchanged: "These products already have this state.",
    noPhoto: "No photo", noPrice: "No price", noSpecs: "No specs", noCategory: "No category", noResults: "No matching products.", empty: "No products yet.",
    edit: "Edit", view: "View on site", archive: "Archive", restore: "Restore to draft", publish: "Publish", unpublish: "Unpublish", seller: "Shop", sellerHint: "A shop listing: moderation and the seller decide whether it is live.", confirmArchive: "Archive",
    name: "Name", sku: "SKU (optional)", brand: "Brand", model: "Model", category: "Category", noneCategory: "No category", description: "Description",
    specs: "Specifications", specsHint: "One “Name: value” per line. The first 3 show on the card.", compat: "Compatibility (optional)", compatHint: "One platform per line.",
    warranty: "Warranty", price: "Price", priceHint: "A plain amount, like 1 250 000. Leave empty to show “Price on request”.", currency: "Currency", stock: "Stock status", status: "Publication status",
    photos: "Photos", photoHint: "The first photo shows on the card. Best: white background, 1000 px or more, product fills the frame.",
    save: "Save", saving: "Saving…", cancel: "Cancel", saved: "Saved", invalidPrice: "Enter a valid price, like 1250000 or 19.99.", publishWarning: "Note: this product is being published without:",
    languages: "Other languages", languagesHint: "The text above is Uzbek. An empty field shows the Uzbek text.", prev: "Previous", next: "Next", loading: "Loading…", categories: "Categories", newCategory: "New category name", addCategory: "Add", rename: "Save", remove: "Delete", confirmRemove: "Delete", failed: "Request failed."
  }
} satisfies Record<Locale, Record<string, string>>;
type Copy = typeof copy.uz;

/** The colour key shown above the list, in the same order as the marks on a row. */
const legend: [string, ReviewTone][] = [
  ["noPhoto", "danger"], ["noPrice", "danger"], ["conflict", "conflict"], ["noSpecs", "warning"], ["noCategory", "warning"], ["noTranslation", "info"],
  ["discontinued", "muted"], ["supplierOnly", "supplier"], ["verified", "verified"], ["staffChecked", "verified"]
];

/** The one-tap states; "unknown" stays in the editor and the filter. */
const stockSwitch = [["IN_STOCK", "stockYes"], ["ON_REQUEST", "stockOrder"], ["OUT_OF_STOCK", "stockNo"]] as const;
/** Above this many products a bulk change asks once more. */
const CONFIRM_FROM = 20;
const statusOptions = ["PUBLISHED", "DRAFT", "ARCHIVED"] as const;
const mediaOf = (product: Pick<AdminProduct, "media">) => Array.isArray(product.media) ? product.media.filter((id): id is string => typeof id === "string") : [];
const hasDetails = (value: unknown) => Boolean(value) && typeof value === "object" && Object.keys(value as object).length > 0;

function gaps(product: { media: unknown; priceMinor: number | null; specifications: unknown; categoryId: string | null }, c: Copy) {
  return [
    mediaOf(product).length === 0 && c.noPhoto,
    product.priceMinor === null && c.noPrice,
    !hasDetails(product.specifications) && c.noSpecs,
    !product.categoryId && c.noCategory
  ].filter((item): item is string => Boolean(item));
}

async function send(path: string, method: string, body?: unknown) {
  const response = await fetch(path, { method, ...(body === undefined ? {} : { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }) });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.error ?? "");
  return result;
}

export function AdminProductManager({ categories }: { categories: AdminCategory[] }) {
  const router = useRouter();
  const { locale } = useSitePreferences();
  const c = copy[locale];
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [stock, setStock] = useState("");
  const [attention, setAttention] = useState(false);
  const [reviewFilter, setReviewFilter] = useState("");
  const [editing, setEditing] = useState<AdminProduct | "new" | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busyId, setBusyId] = useState("");
  // Kept across pages and filters, so products found by several searches can be changed together.
  const [picked, setPicked] = useState<ReadonlySet<string>>(() => new Set());
  const [bulkBusy, setBulkBusy] = useState(false);

  const [products, setProducts] = useState<AdminProduct[]>([]);
  const [total, setTotal] = useState(0);
  const [pageSize, setPageSize] = useState(50);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [version, setVersion] = useState(0);
  const listTop = useRef<HTMLDivElement>(null);
  const failedText = c.failed;

  const filterQuery = new URLSearchParams(Object.entries({ q: query.trim(), status, categoryId, stock, attention: attention ? "1" : "", review: reviewFilter }).filter(([, value]) => value)).toString();

  const reload = useCallback(() => setVersion((value) => value + 1), []);
  // A new filter starts again from the first page.
  useEffect(() => { setPage(1); }, [query, status, categoryId, stock, attention, reviewFilter]);
  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setLoading(true);
      const params = new URLSearchParams(filterQuery);
      params.set("page", String(page));
      try {
        const response = await fetch(`/api/admin/products?${params}`, { signal: controller.signal });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error ?? "");
        setProducts(result.products);
        setTotal(result.total);
        setPageSize(result.pageSize);
        setError("");
      } catch (issue) {
        if (controller.signal.aborted) return;
        setError(issue instanceof Error && issue.message ? issue.message : failedText);
      }
      setLoading(false);
    }, query ? 300 : 0);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [query, filterQuery, page, version, failedText]);

  function goToPage(next: number) {
    setPage(next);
    listTop.current?.scrollIntoView({ block: "start" });
  }
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const firstShown = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const lastShown = Math.min(page * pageSize, total);

  const report = (issue: unknown) => setError(issue instanceof Error && issue.message ? issue.message : c.failed);

  /** Saves at once and paints the rows in place: the list keeps its order and scroll position. */
  async function setStockOf(ids: string[], next: StockStatus) {
    setError(""); setNotice("");
    const result = await send("/api/admin/products/stock", "PATCH", { ids, stockStatus: next });
    const changedIds = new Set(ids);
    setProducts((list) => list.map((item) => changedIds.has(item.id) && !item.shop ? { ...item, stockStatus: next } : item));
    return result.changed as number;
  }
  async function setOneStock(product: AdminProduct, next: StockStatus) {
    if (product.stockStatus === next) return;
    setBusyId(product.id);
    try { await setStockOf([product.id], next); setNotice(`${product.name}: ${c[next]}`); }
    catch (issue) { report(issue); }
    finally { setBusyId(""); }
  }
  async function setPickedStock(next: StockStatus) {
    const ids = [...picked];
    if (ids.length >= CONFIRM_FROM && !window.confirm(`${ids.length} ${c.confirmBulk} «${c[next]}»`)) return;
    setBulkBusy(true);
    try {
      const changed = await setStockOf(ids, next);
      setNotice(changed === 0 ? c.unchanged : `${changed} ${c.changed}: ${c[next]}`);
      setPicked(new Set());
    } catch (issue) { report(issue); }
    finally { setBulkBusy(false); }
  }
  function pick(ids: string[], on: boolean) {
    setPicked((current) => { const next = new Set(current); for (const id of ids) { if (on) next.add(id); else next.delete(id); } return next; });
  }
  async function pickAllFound() {
    setBulkBusy(true); setError("");
    try {
      const response = await fetch(`/api/admin/products?${filterQuery ? `${filterQuery}&` : ""}ids=1`);
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error ?? "");
      pick(result.ids, true);
    } catch (issue) { report(issue); }
    finally { setBulkBusy(false); }
  }
  const pageIds = products.filter((product) => !product.shop).map((product) => product.id);
  const pagePicked = pageIds.length > 0 && pageIds.every((id) => picked.has(id));

  async function quickUpdate(product: AdminProduct, next: string) {
    if (next === "ARCHIVED" && !window.confirm(`${c.confirmArchive}: ${product.name}?`)) return;
    setBusyId(product.id); setError(""); setNotice("");
    try {
      await send(`/api/products/${product.id}`, next === "ARCHIVED" ? "DELETE" : "PATCH", next === "ARCHIVED" ? undefined : { status: next });
      setNotice(c.saved);
      reload();
      router.refresh();
    } catch (issue) { setError(issue instanceof Error && issue.message ? issue.message : c.failed); }
    finally { setBusyId(""); }
  }

  async function markChecked(product: AdminProduct) {
    setBusyId(product.id); setError(""); setNotice("");
    try {
      await send("/api/admin/products/review", "POST", { id: product.id, action: "checked" });
      setNotice(c.saved);
      reload();
    } catch (issue) { setError(issue instanceof Error && issue.message ? issue.message : c.failed); }
    finally { setBusyId(""); }
  }

  return <section className="panel-card admin-panel-section active admin-products">
    <ToastMessage message={error || notice} variant={error ? "error" : "success"} />
    <div className="admin-products-head">
      <p className="muted">{locale === "en" ? "Total" : locale === "ru" ? "Всего" : "Jami"}: {total}</p>
      <button className="button" type="button" onClick={() => setEditing("new")}>+ {c.add}</button>
    </div>
    <div className="admin-products-filters" ref={listTop}>
      <input type="search" aria-label={c.search} placeholder={c.search} value={query} onChange={(event) => setQuery(event.target.value)} />
      <select aria-label={c.status} value={status} onChange={(event) => setStatus(event.target.value)}>
        <option value="">{c.allStatus}</option>
        {statusOptions.map((value) => <option key={value} value={value}>{c[value]}</option>)}
      </select>
      <select aria-label={c.category} value={categoryId} onChange={(event) => setCategoryId(event.target.value)}>
        <option value="">{c.allCategories}</option>
        {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
      </select>
      <select aria-label={c.stock} value={stock} onChange={(event) => setStock(event.target.value)}>
        <option value="">{c.allStock}</option>
        {STOCK_STATUSES.map((value) => <option key={value} value={value}>{c[value]}</option>)}
      </select>
      <select aria-label={c.reviewLegend} value={reviewFilter} onChange={(event) => setReviewFilter(event.target.value)}>
        <option value="">{c.reviewAll}</option>
        {REVIEW_FILTERS.map((value) => <option key={value} value={value}>{c[`filter_${value}` as keyof Copy]}</option>)}
      </select>
      <label className="admin-products-toggle"><input type="checkbox" checked={attention} onChange={(event) => setAttention(event.target.checked)} /> {c.attention}</label>
    </div>
    <ul className="admin-review-legend" aria-label={c.reviewLegend}>
      {legend.map(([key, tone]) => <li key={key}><i className={`admin-review-chip is-${tone}`}>{c[`chip_${key}` as keyof Copy]}</i></li>)}
    </ul>

    {pageIds.length > 0 && <div className="admin-pick-head">
      <label className="admin-products-toggle"><input type="checkbox" checked={pagePicked} onChange={(event) => pick(pageIds, event.target.checked)} /> {c.pickPage}</label>
      {pages > 1 && <button className="button secondary small" type="button" disabled={bulkBusy || loading} onClick={() => void pickAllFound()}>{c.pickAll}</button>}
      <span className="small muted">{c.stockHint}</span>
    </div>}

    {/* One block for the list and the bar: the bar sticks to the screen only inside a shared parent. */}
    <div className="admin-products-body">
    {loading && products.length === 0
      ? <div className="empty-state" role="status">{c.loading}</div>
      : products.length === 0
      ? <div className="empty-state">{filterQuery ? c.noResults : c.empty}</div>
      : <ul className="admin-product-list" aria-busy={loading}>{products.map((product) => {
        const ids = mediaOf(product);
        const chips = reviewChips(product, product.review);
        return <li className="admin-product-row" key={product.id} data-picked={picked.has(product.id) || undefined}>
          <label className="admin-product-pick">{!product.shop && <input type="checkbox" aria-label={`${c.pick}: ${product.name}`} checked={picked.has(product.id)} onChange={(event) => pick([product.id], event.target.checked)} />}</label>
          <div className="admin-product-thumb">
            {/* Admin thumbnails need no optimizer: staff may be reviewing just-uploaded originals. */}
            {ids[0] ? <img src={`/api/media/${ids[0]}`} alt="" loading="lazy" /> : <ProductVisual categorySlug={product.category?.slug} productSlug={product.slug} name={product.name} />}
          </div>
          <div className="admin-product-main">
            <strong>{product.name}</strong>
            <span className="small muted">{[product.brand, product.model, product.sku, product.category?.name].filter(Boolean).join(" · ") || "—"}</span>
            {product.shop && <span className="small muted" title={c.sellerHint}>{c.seller}: <Link href={`/s/${product.shop.slug}`} target="_blank">{product.shop.name}</Link></span>}
            {chips.length > 0 && <span className="admin-product-gaps">{chips.map((chip) => <i key={chip.key} className={`admin-review-chip is-${chip.tone}`} title={chip.detail}>{c[`chip_${chip.key}` as keyof Copy]}{chip.detail ? `: ${chip.detail}` : ""}</i>)}</span>}
          </div>
          <div className="admin-product-facts">
            <strong>{product.priceMinor === null ? "—" : formatMinor(product.priceMinor, product.currency, locale)}</strong>
            <span className={`admin-status-pill is-${product.status.toLowerCase()}`}>{c[product.status as keyof Copy] ?? product.status}</span>
          </div>
          <div className="admin-product-tools">
          {product.shop
            ? <span className="admin-stock-text small muted">{c[product.stockStatus as keyof Copy] ?? product.stockStatus}</span>
            : <div className="admin-stock-switch" role="group" aria-label={`${c.stock}: ${product.name}`}>
              {stockSwitch.map(([value, label]) => <button key={value} type="button" data-stock={value} aria-pressed={product.stockStatus === value} disabled={busyId === product.id || bulkBusy} onClick={() => void setOneStock(product, value)}>{c[label]}</button>)}
            </div>}
          <div className="admin-product-actions">
            <button className="button secondary small" type="button" onClick={() => setEditing(product)}>{c.edit}</button>
            {needsCheck(product.review) && <button className="button ghost small" type="button" title={c.markCheckedHint} disabled={busyId === product.id} onClick={() => void markChecked(product)}>✓ {c.markChecked}</button>}
            {product.status === "PUBLISHED" && <Link className="button ghost small" href={`/products/${product.slug}`} target="_blank">{c.view}</Link>}
            {product.status === "DRAFT" && !product.shop && <button className="button ghost small" type="button" disabled={busyId === product.id} onClick={() => void quickUpdate(product, "PUBLISHED")}>{c.publish}</button>}
            {product.status === "PUBLISHED" && !product.shop && <button className="button ghost small" type="button" disabled={busyId === product.id} onClick={() => void quickUpdate(product, "DRAFT")}>{c.unpublish}</button>}
            {product.status === "ARCHIVED" && product.shop ? null : product.status === "ARCHIVED"
              ? <button className="button ghost small" type="button" disabled={busyId === product.id} onClick={() => void quickUpdate(product, "DRAFT")}>{c.restore}</button>
              : <button className="button danger small" type="button" disabled={busyId === product.id} onClick={() => void quickUpdate(product, "ARCHIVED")}>{c.archive}</button>}
          </div>
          </div>
        </li>;
      })}</ul>}

    {picked.size > 0 && <div className="admin-bulk-bar" role="group" aria-label={c.stock}>
      <strong role="status">{picked.size} {c.picked}</strong>
      <div className="admin-stock-switch">
        {stockSwitch.map(([value]) => <button key={value} type="button" data-stock={value} disabled={bulkBusy} onClick={() => void setPickedStock(value)}>{c[value]}</button>)}
      </div>
      <button className="button secondary small" type="button" aria-label={c.unpick} disabled={bulkBusy} onClick={() => setPicked(new Set())}>{c.cancel}</button>
    </div>}

    </div>

    {pages > 1 && <nav className="admin-products-pager" aria-label={c.search}>
      <button className="button secondary small" type="button" disabled={page <= 1 || loading} onClick={() => goToPage(page - 1)}>← {c.prev}</button>
      <span className="small muted">{firstShown}–{lastShown} / {total}</span>
      <button className="button secondary small" type="button" disabled={page >= pages || loading} onClick={() => goToPage(page + 1)}>{c.next} →</button>
    </nav>}

    <CategoryManager categories={categories} c={c} />
    {editing && <ProductEditor key={editing === "new" ? "new" : editing.id} product={editing === "new" ? null : editing} categories={categories} c={c} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); setError(""); setNotice(c.saved); reload(); router.refresh(); }} />}
  </section>;
}

function ProductEditor({ product, categories, c, onClose, onSaved }: { product: AdminProduct | null; categories: AdminCategory[]; c: Copy; onClose: () => void; onSaved: () => void }) {
  const [media, setMedia] = useState<string[]>(() => product ? mediaOf(product) : []);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const priceMinor = parseMajorPrice(String(data.get("price") ?? ""));
    if (priceMinor !== null && !Number.isSafeInteger(priceMinor)) { setError(c.invalidPrice); return; }
    setBusy(true); setError("");
    try {
      const body = {
        name: data.get("name"), description: data.get("description"), sku: data.get("sku"),
        brand: data.get("brand"), model: data.get("model"), warrantyDescription: data.get("warrantyDescription"),
        categoryId: data.get("categoryId") || null,
        specifications: parseProductDetails(String(data.get("specifications") ?? ""), "specifications"),
        compatibility: parseProductDetails(String(data.get("compatibility") ?? ""), "compatibility"),
        priceMinor, currency: data.get("currency"), stockStatus: data.get("stockStatus"), status: data.get("status"), media,
        translations: Object.fromEntries((["ru", "en"] as const).map((language) => [language, {
          ...(String(data.get(`${language}Name`) ?? "").trim() ? { name: String(data.get(`${language}Name`)).trim() } : {}),
          ...(String(data.get(`${language}Description`) ?? "").trim() ? { description: String(data.get(`${language}Description`)).trim() } : {}),
          specifications: parseProductDetails(String(data.get(`${language}Specifications`) ?? ""), "specifications"),
          compatibility: parseProductDetails(String(data.get(`${language}Compatibility`) ?? ""), "compatibility")
        }]))
      };
      if (body.status === "PUBLISHED" && product?.status !== "PUBLISHED") {
        const missing = gaps({ media, priceMinor, specifications: body.specifications, categoryId: body.categoryId as string | null }, c);
        if (missing.length && !window.confirm(`${c.publishWarning}\n${missing.join(", ")}`)) { setBusy(false); return; }
      }
      await send(product ? `/api/products/${product.id}` : "/api/products", product ? "PATCH" : "POST", body);
      onSaved();
    } catch (issue) { setError(issue instanceof Error && issue.message ? issue.message : c.failed); }
    finally { setBusy(false); }
  }

  return <SiteDialog className="admin-product-dialog" title={product ? `${c.edit}: ${product.name}` : c.add} onClose={onClose}>
    <form className="form admin-product-form" onSubmit={submit}>
      <div className="field"><label>{c.photos}</label><MediaUploader scope="PRODUCTS" value={media} onChange={setMedia} reorderable hideLabel /><p className="small muted">{c.photoHint}</p></div>
      <div className="form-row"><div className="field"><label>{c.name}</label><input name="name" defaultValue={product?.name ?? ""} required minLength={2} maxLength={160} /></div><div className="field"><label>{c.category}</label><select name="categoryId" defaultValue={product?.categoryId ?? ""}><option value="">{c.noneCategory}</option>{categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}</select></div></div>
      <div className="form-row admin-form-3"><div className="field"><label>{c.brand}</label><input name="brand" defaultValue={product?.brand ?? ""} maxLength={100} /></div><div className="field"><label>{c.model}</label><input name="model" defaultValue={product?.model ?? ""} maxLength={120} /></div><div className="field"><label>{c.sku}</label><input name="sku" defaultValue={product?.sku ?? ""} maxLength={80} /></div></div>
      <div className="form-row admin-form-price"><div className="field"><label>{c.price}</label><input name="price" inputMode="decimal" autoComplete="off" defaultValue={minorToMajorInput(product?.priceMinor)} placeholder="1250000" /></div><div className="field"><label>{c.currency}</label><select name="currency" defaultValue={product?.currency ?? "UZS"}>{product && !supportedCurrencies.some((code) => code === product.currency) && <option value={product.currency}>{product.currency}</option>}{supportedCurrencies.map((code) => <option key={code} value={code}>{code}</option>)}</select></div></div>
      <p className="small muted">{c.priceHint}</p>
      <div className="form-row"><div className="field"><label>{c.stock}</label><select name="stockStatus" defaultValue={product?.stockStatus ?? "IN_STOCK"}>{STOCK_STATUSES.map((value) => <option key={value} value={value}>{c[value]}</option>)}</select></div><div className="field"><label>{c.status}</label><select name="status" defaultValue={product?.status ?? "DRAFT"}>{statusOptions.map((value) => <option key={value} value={value}>{c[value]}</option>)}</select></div></div>
      {product?.shop && <p className="small muted">{c.sellerHint} {c.seller}: {product.shop.name}</p>}
      <div className="field"><label>{c.description}</label><textarea name="description" rows={4} defaultValue={product?.description ?? ""} required minLength={5} maxLength={5000} /></div>
      <div className="form-row"><div className="field"><label>{c.specs}</label><textarea name="specifications" rows={5} defaultValue={formatProductDetails(product?.specifications)} placeholder={"Portlar: 8\nTezlik: 1 Gbit/s"} /><small className="muted">{c.specsHint}</small></div><div className="field"><label>{c.compat}</label><textarea name="compatibility" rows={5} defaultValue={formatProductDetails(product?.compatibility)} placeholder={"Windows\nLinux"} /><small className="muted">{c.compatHint}</small></div></div>
      <details className="admin-records-accordion admin-product-languages">
        <summary>{c.languages}</summary>
        <p className="small muted">{c.languagesHint}</p>
        {(["ru", "en"] as const).map((language) => {
          const own = (product?.translations as Record<string, { name?: string; description?: string; specifications?: unknown; compatibility?: unknown } | undefined> | null | undefined)?.[language];
          const label = language === "ru" ? "Русский" : "English";
          return <fieldset key={language}>
            <legend>{label}</legend>
            <div className="field"><label>{c.name}</label><input name={`${language}Name`} defaultValue={own?.name ?? ""} maxLength={200} /></div>
            <div className="field"><label>{c.description}</label><textarea name={`${language}Description`} rows={4} defaultValue={own?.description ?? ""} maxLength={5000} /></div>
            <div className="form-row"><div className="field"><label>{c.specs}</label><textarea name={`${language}Specifications`} rows={5} defaultValue={formatProductDetails(own?.specifications)} /></div><div className="field"><label>{c.compat}</label><textarea name={`${language}Compatibility`} rows={5} defaultValue={formatProductDetails(own?.compatibility)} /></div></div>
          </fieldset>;
        })}
      </details>
      <div className="field"><label>{c.warranty}</label><input name="warrantyDescription" defaultValue={product?.warrantyDescription ?? ""} maxLength={500} /></div>
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="hero-actions"><button className="button" disabled={busy}>{busy ? c.saving : c.save}</button><button className="button ghost" type="button" onClick={onClose}>{c.cancel}</button></div>
    </form>
  </SiteDialog>;
}

function CategoryManager({ categories, c }: { categories: AdminCategory[]; c: Copy }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  async function run(action: () => Promise<unknown>) {
    setError(""); setNotice("");
    try { await action(); setNotice(c.saved); router.refresh(); }
    catch (issue) { setError(issue instanceof Error && issue.message ? issue.message : c.failed); }
  }
  return <details className="admin-records-accordion admin-category-manager">
    <summary>{c.categories} · {categories.length}</summary>
    <div className="admin-category-body">
      <ToastMessage message={error || notice} variant={error ? "error" : "success"} />
      <form className="admin-category-add" onSubmit={(event) => { event.preventDefault(); void run(async () => { await send("/api/product-categories", "POST", { name }); setName(""); }); }}>
        <input aria-label={c.newCategory} placeholder={c.newCategory} value={name} required minLength={2} maxLength={80} onChange={(event) => setName(event.target.value)} />
        <button className="button secondary">{c.addCategory}</button>
      </form>
      <ul className="admin-category-list">{categories.map((category) => <li key={category.id}>
        <form onSubmit={(event) => { event.preventDefault(); const next = String(new FormData(event.currentTarget).get("name") ?? ""); void run(() => send(`/api/product-categories/${category.id}`, "PATCH", { name: next })); }}>
          <input name="name" aria-label={c.name} defaultValue={category.name} required minLength={2} maxLength={80} />
          <span className="small muted">{category._count.products}</span>
          <button className="button secondary small">{c.rename}</button>
          <button className="button danger small" type="button" disabled={category._count.products > 0} onClick={() => { if (window.confirm(`${c.confirmRemove}: ${category.name}?`)) void run(() => send(`/api/product-categories/${category.id}`, "DELETE")); }}>{c.remove}</button>
        </form>
      </li>)}</ul>
    </div>
  </details>;
}
