import Link from "next/link";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { AddToCartButton } from "@/components/cart";
import { MobileBuyBar, ProductTrust, RecentlyViewed, TrackProductView } from "@/components/shop-extras";
import { ProductGallery } from "@/components/product-media";
import { ProductCard } from "@/components/product-card";
import { ProductGuidance } from "@/components/product-guidance";
import { CompareButton, CompareTray } from "@/components/product-compare";
import { ShopText as S } from "@/components/shop-text";
import { catalogMedia } from "@/lib/catalog-media";
import { coverMedia, detailRows } from "@/lib/catalog-utils";
import { inquiryHref } from "@/lib/journey-copy";
import { AnswerComing, AnswerForm, HelperAnswer, QuestionForm, ReviewForm } from "@/components/product-feedback";
import { ExpandableText, ProductDetailTabs } from "@/components/product-detail-tabs";
import { CurrencyPrice, CurrencySelector } from "@/components/currency-context";
import { formatDate } from "@/lib/format";
import { Localized, LocalizedSpecs, LocalizedText } from "@/components/localized";
import { categoryName, perLocale, productVariants } from "@/lib/product-i18n";
import type { Locale } from "@/lib/messages";
import { LOW_STOCK } from "@/lib/marketplace";
import { SITE_OG_IMAGE, jsonLd, snippet } from "@/lib/structured-data";
import { siteOrigin } from "@/lib/site-origin";
import { AI_SENDER, STAFF_SENDER } from "@/lib/conversations";
import { loadAiSettings } from "@/lib/ai-server";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{ slug: string }> };

const schemaAvailability: Record<string, string> = {
  IN_STOCK: "https://schema.org/InStock",
  OUT_OF_STOCK: "https://schema.org/OutOfStock",
  ON_REQUEST: "https://schema.org/PreOrder"
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const product = await prisma.product.findFirst({ where: { slug, status: "PUBLISHED" }, select: { name: true, description: true, media: true, priceMinor: true } });
  if (!product) return { title: { absolute: "Mahsulot topilmadi | Tecsecure" }, robots: { index: false } };
  const cover = coverMedia((await catalogMedia([product]))(product.media));
  const description = snippet(product.description);
  return {
    // People search "<model> narxi"; the word is used only when the page really shows a price.
    title: { absolute: product.priceMinor !== null ? `${product.name} narxi, Toshkent | Tecsecure` : `${product.name} | Tecsecure` },
    description,
    alternates: { canonical: `/products/${slug}` },
    openGraph: { title: product.name, description, type: "website", images: cover?.mimeType.startsWith("image/") ? [`/api/media/${cover.id}`] : [SITE_OG_IMAGE] }
  };
}

const relatedInclude = { category: { select: { name: true, slug: true } }, shop: { select: { name: true, slug: true } } } as const;
const RELATED = 4;

/**
 * The next products of the category by name, going round to the start at the end. Neighbours by name are close
 * models, and every product gets a plain link from the ones before it: the catalogue itself loads further
 * products while scrolling, which a search engine does not do.
 */
async function relatedProducts(categoryId: string, product: { id: string; name: string }) {
  const where = { status: "PUBLISHED" as const, categoryId, id: { not: product.id } };
  const orderBy = [{ name: "asc" as const }, { id: "asc" as const }];
  const after = await prisma.product.findMany({ where: { ...where, OR: [{ name: { gt: product.name } }, { name: product.name, id: { gt: product.id } }] }, include: relatedInclude, orderBy, take: RELATED });
  if (after.length === RELATED) return after;
  const first = await prisma.product.findMany({ where: { ...where, id: { notIn: [product.id, ...after.map((item) => item.id)] } }, include: relatedInclude, orderBy, take: RELATED - after.length });
  return [...after, ...first];
}

function maskName(name: string) {
  const [first, second] = name.trim().split(/\s+/);
  return second ? `${first} ${second[0]}.` : first;
}

function Stars({ value }: { value: number }) {
  const rounded = Math.round(value);
  return <span className="shop-stars" role="img" aria-label={`${value.toFixed(1)} / 5`}>{[1, 2, 3, 4, 5].map((n) => <span key={n} className={n <= rounded ? "on" : ""}>★</span>)}</span>;
}

export default async function ProductDetailPage({ params }: Props) {
  const { slug } = await params;
  const product = await prisma.product.findFirst({ where: { slug, status: "PUBLISHED" }, include: { category: true, shop: { select: { name: true, slug: true, city: true } } } });
  if (!product) notFound();
  // Views feed the shop's statistics; counting never holds up the page. Plain SQL, because Prisma would also move
  // updatedAt, and the sitemap's lastmod would then say "changed" after every visit.
  void prisma.$executeRaw`UPDATE "Product" SET "viewCount" = "viewCount" + 1 WHERE "id" = ${product.id}`.catch(() => undefined);
  const user = await getCurrentUser();
  const isCustomer = user?.role === "CUSTOMER";
  const canAnswer = Boolean(user && (user.role === "FOUNDER" || user.role === "ADMIN" || (user.role === "STAFF" && user.permissions.includes("PRODUCTS"))));

  const [related, reviews, questions, canReview, alreadyReviewed] = await Promise.all([
    product.categoryId ? relatedProducts(product.categoryId, product) : [],
    prisma.productReview.findMany({ where: { productId: product.id }, orderBy: { createdAt: "desc" }, take: 50, include: { user: { select: { name: true } } } }),
    prisma.productQuestion.findMany({
      where: { productId: product.id, ...(canAnswer ? {} : { OR: [{ answer: { not: null } }, ...(user ? [{ userId: user.id }] : [])] }) },
      orderBy: { createdAt: "desc" },
      take: 50,
      include: { user: { select: { name: true } } }
    }),
    isCustomer ? prisma.orderItem.findFirst({ where: { productId: product.id, order: { customerId: user.id, status: "DELIVERED" } }, select: { id: true } }) : null,
    isCustomer ? prisma.productReview.findUnique({ where: { productId_userId: { productId: product.id, userId: user.id } }, select: { id: true } }) : null
  ]);

  // Questions without a public answer: what was written in their conversation, for the asker and staff only.
  const open = questions.filter(question => !question.answer);
  const [threads, aiMode] = await Promise.all([
    open.length ? prisma.portalConversation.findMany({ where: { sourceType: "PRODUCT_QUESTION", sourceId: { in: open.map(question => question.id) } }, select: { sourceId: true, messages: { where: { sender: { in: [AI_SENDER, STAFF_SENDER] } }, orderBy: { createdAt: "asc" }, take: 20, select: { sender: true, body: true } } } }) : [],
    isCustomer ? loadAiSettings().then(settings => settings.chat, () => "OFF" as const) : "OFF" as const
  ]);
  const replyTo = (id: string) => { const messages = threads.find(thread => thread.sourceId === id)?.messages ?? []; return messages.find(message => message.sender === STAFF_SENDER) ?? messages[0]; };
  const isFresh = (date: Date) => Date.now() - date.getTime() < 60_000;

  const getMedia = await catalogMedia([product, ...related]);
  const assets = getMedia(product.media);
  const text = productVariants(product);
  const names = perLocale((locale) => text[locale].name);
  const descriptions = perLocale((locale) => text[locale].description);
  const detailSpecsFor = (locale: Locale) => {
    const rows: [ReactNode, string][] = [...detailRows(text[locale].specifications)];
    if (product.brand) rows.unshift([<S id="brand" key="brand" />, product.brand]);
    if (product.model) rows.unshift([<S id="model" key="model" />, product.model]);
    if (product.sku) rows.push(["SKU", product.sku]);
    if (product.warrantyDescription) rows.push([<S id="warranty" key="warranty" />, product.warrantyDescription]);
    for (const [label, value] of detailRows(text[locale].compatibility)) rows.push([label || <S id="compatibility" key={value} />, value]);
    return rows;
  };
  const priced = product.priceMinor !== null;
  const average = reviews.length ? reviews.reduce((s, r) => s + r.rating, 0) / reviews.length : 0;
  const distribution = [5, 4, 3, 2, 1].map((n) => ({ n, count: reviews.filter((r) => r.rating === n).length }));
  const stockKey = product.stockStatus === "IN_STOCK" || product.stockStatus === "ON_REQUEST" || product.stockStatus === "OUT_OF_STOCK" ? product.stockStatus : "UNKNOWN";
  const cover = coverMedia(assets);
  const origin = siteOrigin();
  const pageUrl = `${origin}/products/${product.slug}`;
  const structuredData = [{
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    url: pageUrl,
    description: product.description,
    ...(product.sku ? { sku: product.sku } : {}),
    ...(product.brand && product.model ? { mpn: product.model } : {}),
    ...(product.brand ? { brand: { "@type": "Brand", name: product.brand } } : {}),
    ...(cover?.mimeType.startsWith("image/") ? { image: `${origin}/api/media/${cover.id}` } : {}),
    ...(reviews.length ? { aggregateRating: { "@type": "AggregateRating", ratingValue: average.toFixed(1), reviewCount: reviews.length } } : {}),
    ...(priced ? { offers: { "@type": "Offer", url: pageUrl, price: (product.priceMinor as number) / 100, priceCurrency: product.currency, ...(schemaAvailability[stockKey] ? { availability: schemaAvailability[stockKey] } : {}) } } : {})
  }, {
    // The same trail as the visible breadcrumb above the product.
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Uskunalar do‘koni", item: `${origin}/products` },
      ...(product.category ? [{ "@type": "ListItem", position: 2, name: categoryName(product.category.name, "uz"), item: `${origin}/products?category=${product.category.slug}` }] : []),
      { "@type": "ListItem", position: product.category ? 3 : 2, name: product.name, item: pageUrl }
    ]
  }];
  return <div className="container page-shell shop-page">
    {/* "<" is escaped so catalog text cannot close the script element. */}
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(structuredData) }} />
    <nav className="shop-crumbs" aria-label="Breadcrumb">
      <Link href="/products"><S id="catalog" /></Link><span>/</span>
      {product.category && <><Link href={`/products?category=${product.category.slug}`}><Localized values={perLocale((locale) => categoryName(product.category!.name, locale))} /></Link><span>/</span></>}
      <span aria-current="page"><Localized values={names} /></span>
    </nav>

    <CompareTray />
    <div className="shop-pdp">
      <div className="shop-pdp-media">
        <ProductGallery assets={assets} title={product.name} slug={product.slug} categorySlug={product.category?.slug} />
      </div>

      <div className="shop-pdp-info">
        {(product.brand || product.category) && <span className="shop-card-cat"><Localized values={perLocale((locale) => [product.brand, product.category ? categoryName(product.category.name, locale) : null].filter(Boolean).join(" · "))} /></span>}
        <h1><Localized values={names} /></h1>
        <div className="shop-meta-row">
          {reviews.length > 0 && <div className="shop-rating-link">
            <Stars value={average} />
            <strong>{average.toFixed(1)}</strong>
            <span className="muted">{reviews.length} <S id="reviews" /></span>
          </div>}
          {product.sku && <span className="muted">SKU: {product.sku}</span>}
        </div>
        <Localized values={perLocale((locale) => {
          const specs = detailRows(text[locale].specifications);
          return specs.length > 0
            ? <ul className="shop-highlights">
              {product.model && <li><span><S id="model" /></span><strong>{product.model}</strong></li>}
              {specs.slice(0, 5).map(([k, v], i) => <li key={`${k}-${i}`}><span>{k || "•"}</span><strong>{v}</strong></li>)}
            </ul>
            : <div className="shop-pdp-lead"><ExpandableText text={text[locale].description} /></div>;
        })} />
      </div>

      <aside className="shop-buybox" aria-label="Xarid">
        <div className={`shop-price${priced ? "" : " is-request"}`}>
          {priced ? <CurrencyPrice amountMinor={product.priceMinor!} currency={product.currency} /> : <S id="priceRequest" />}
        </div>
        <span className={`shop-stock ${stockKey === "IN_STOCK" ? "in" : stockKey === "OUT_OF_STOCK" ? "out" : stockKey === "ON_REQUEST" ? "req" : ""}`}><S id={stockKey} /></span>
        {product.stockQuantity !== null && product.stockQuantity > 0 && product.stockQuantity <= LOW_STOCK && <span className="shop-stock-left"><Localized values={{ uz: `Faqat ${product.stockQuantity} dona qoldi`, ru: `Осталось ${product.stockQuantity} шт.`, en: `Only ${product.stockQuantity} left` }} /></span>}
        {product.shop && <div className="shop-seller-box">
          <span className="muted"><Localized values={{ uz: "Sotuvchi", ru: "Продавец", en: "Seller" }} /></span>
          <Link href={`/s/${product.shop.slug}`}><strong>{product.shop.name}</strong></Link>{product.shop.city ? <span className="muted"> · {product.shop.city}</span> : null}
          <small className="muted"><Localized values={{ uz: "Do‘kon o‘zi jo‘natadi. To‘lov oldindan, Tecsecure orqali.", ru: "Магазин отправляет сам. Оплата заранее, через Tecsecure.", en: "The shop ships it. Paid in advance, through Tecsecure." }} /></small>
        </div>}
        <AddToCartButton product={{ productId: product.id, name: product.name, slug: product.slug, categorySlug: product.category?.slug ?? null }} disabled={stockKey === "OUT_OF_STOCK"} />
        <ProductTrust />
        <Link className="button secondary" href={inquiryHref(product.name)}><S id="quote" /></Link>
        <CompareButton product={{ id: product.id, name: product.name, category: product.category?.slug ?? "" }} />
        <CurrencySelector />
      </aside>
    </div>

    <ProductDetailTabs tabs={[
      {
        id: "description",
        label: <S id="description" />,
        content: <section>
          <h2><S id="description" /></h2>
          <LocalizedText values={descriptions} />
        </section>
      },
      {
        id: "specs",
        label: <S id="specs" />,
        content: <section>
          <h2><S id="specs" /></h2>
          <LocalizedSpecs rows={perLocale(detailSpecsFor)} />
        </section>
      },
      {
        id: "reviews",
        label: <S id="reviews" />,
        count: reviews.length,
        content: <section>
          <h2><S id="reviews" /></h2>
          {reviews.length > 0 && <div className="shop-reviews-head">
            <div className="shop-score"><strong>{average.toFixed(1)}</strong><Stars value={average} /><span className="muted small">{reviews.length} <S id="reviews" /></span></div>
            <div className="shop-dist">
              {distribution.map(({ n, count }) => <div key={n}><span>{n} ★</span><div className="shop-bar"><i style={{ width: `${(count / reviews.length) * 100}%` }} /></div><span>{count}</span></div>)}
            </div>
          </div>}
          {isCustomer && canReview && !alreadyReviewed && <ReviewForm productId={product.id} />}
          {isCustomer && !canReview && <p className="small muted"><S id="reviewNote" /></p>}
          {!user && <p className="small muted"><Link href={`/login?next=${encodeURIComponent(`/products/${product.slug}`)}`}><S id="signInReview" /></Link></p>}
          {reviews.length === 0 ? <p className="muted"><S id="noReviews" /></p> : <div className="shop-review-list">
            {reviews.map((r) => <article key={r.id} className="shop-review">
              <header><strong>{maskName(r.user.name)}</strong><Stars value={r.rating} /><span className="muted small">{formatDate(r.createdAt)}</span><span className="shop-verified"><S id="verifiedBuyer" /></span></header>
              {r.pros && <p><b><S id="pros" />:</b> {r.pros}</p>}
              {r.cons && <p><b><S id="cons" />:</b> {r.cons}</p>}
              <p>{r.comment}</p>
            </article>)}
          </div>}
        </section>
      },
      {
        id: "questions",
        label: <S id="questions" />,
        count: questions.length,
        content: <section>
          <h2><S id="questions" /></h2>
          {isCustomer && <QuestionForm productId={product.id} assistant={aiMode !== "OFF"} />}
          {!user && <p className="small muted"><Link href={`/login?next=${encodeURIComponent(`/products/${product.slug}`)}`}><S id="signInQuestion" /></Link></p>}
          {questions.length === 0 ? <p className="muted"><S id="noQuestions" /></p> : <div className="shop-review-list">
            {questions.map((q) => { const reply = q.answer ? undefined : replyTo(q.id); return <article key={q.id} className="shop-review">
              <header><strong>{maskName(q.user.name)}</strong><span className="muted small">{formatDate(q.createdAt)}</span></header>
              <p>{q.question}</p>
              {(q.answer || reply?.sender === STAFF_SENDER) && <p className="shop-answer"><b>Tecsecure:</b> {q.answer ?? reply?.body}</p>}
              {reply?.sender === AI_SENDER && <HelperAnswer body={reply.body} />}
              {!q.answer && canAnswer && <AnswerForm productId={product.id} questionId={q.id} />}
              {!q.answer && !canAnswer && !reply && (aiMode === "AUTO" && isFresh(q.createdAt) ? <AnswerComing /> : <p className="small muted"><S id="awaitingAnswer" /></p>)}
            </article>; })}
          </div>}
        </section>
      }
    ]} />

    <ProductGuidance name={product.name} warranty={product.warrantyDescription} />
    {related.length > 0 && <section className="shop-section">
      <h2><S id="related" /></h2>
      <div className="shop-grid shop-grid-related">
        {related.map((item) => <ProductCard key={item.id} product={item} assets={getMedia(item.media)} />)}
      </div>
    </section>}
    <RecentlyViewed exclude={product.slug} />
    <TrackProductView product={{ slug: product.slug, name: product.name, imageId: cover?.mimeType.startsWith("image/") ? cover.id : null, priceMinor: product.priceMinor, currency: product.currency }} />
    <MobileBuyBar anchor=".shop-buybox .shop-cart-action" line={{ productId: product.id, name: product.name, slug: product.slug, categorySlug: product.category?.slug ?? null }} priceMinor={product.priceMinor} currency={product.currency} available={stockKey !== "OUT_OF_STOCK"} />
  </div>;
}
