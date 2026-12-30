"use client";

import { growthCopy } from "@/lib/growth-copy";
import { FormEvent, useMemo, useRef, useState } from "react";
import type { RequestStatus } from "@prisma/client";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useSitePreferences } from "@/components/site-preferences";
import { ToastMessage } from "@/components/toast-provider";
import { UiIcon, type IconName } from "@/components/ui-icon";
import { AdminOverview, type AdminOverviewData } from "@/components/admin-overview";
import { siteCopy } from "@/lib/site-copy";
import { StaffManagement } from "@/components/staff-management";
import { SiteBlockManager, type SiteBlockRecord } from "@/components/site-block-manager";
import { AdminHomeLayout } from "@/components/admin-home-layout";
import { PortfolioManager } from "@/components/portfolio-manager";
import { WalletReviewManager } from "@/components/wallet-panel";
import { TecGiftManager } from "@/components/tec-gift-manager";
import { SystemStatus } from "@/components/system-status";
import { AdminIntegrations } from "@/components/admin-integrations";
import { AdminDeliverySettings } from "@/components/admin-delivery-settings";
import { AdminPromoSettings } from "@/components/admin-promo-settings";
import { AdminHomeFacts } from "@/components/admin-home-facts";
import { AdminPartnerBrands } from "@/components/admin-partner-brands";
import { MediaGallery, MediaUploader } from "@/components/media-uploader";
import { AdminProductManager, type AdminCategory } from "@/components/admin-product-manager";
import { LearningContentManager } from "@/components/learning-content-manager";
import { ServiceOrderPanel, type ServiceOrderSummary } from "@/components/service-order-panel";
import type { AdminModule } from "@/lib/auth";
import type { MessageKey } from "@/lib/messages";
import { isSiteDesign, type SiteDesign } from "@/lib/site-designs";
import { AdminThemePicker } from "@/components/site-theme/admin-theme-picker";
import { announceSavedTheme } from "@/components/site-theme/site-theme-sync";
import { parseSiteTheme, themeCode } from "@/lib/site-theme";
import { canTransitionRequest } from "@/lib/request-status";
import { shortReference } from "@/lib/crm";
import { AssignControl, DesktopOnlyNote, RequestNotes } from "./staff-work-tools";

const mineWords = { uz: "Menga biriktirilgan", ru: "Назначены мне", en: "Assigned to me" } as const;
import { statusText } from "@/lib/status-labels";
import { AdminInvoiceCreate, AdminQuoteForm, OpenProjectButton, ProjectStatusActions } from "./admin-project-tools";
import { formatDate, formatDateTime, formatNumber, minorToMajorInput, parseMajorPrice } from "@/lib/format";

type Service = { id: string; name: string; description: string; icon: string | null; status: string; pricingType: string; startingPriceMinor: number | null; currency: string; availability: boolean; media: unknown; sortOrder: number; seoPath: string | null; translations: unknown };

function serviceTranslation(value: unknown, locale: "ru" | "en", field: "name" | "description"): string {
  if (!value || typeof value !== "object") return "";
  const entry = (value as Record<string, unknown>)[locale];
  if (!entry || typeof entry !== "object") return "";
  const text = (entry as Record<string, unknown>)[field];
  return typeof text === "string" ? text : "";
}
type RequestRecord = {
  id: string;
  reference: string;
  name: string;
  phone: string;
  email: string | null;
  organizationName: string | null;
  city: string | null;
  location: string | null;
  budgetRange: string | null;
  preferredContactTime: string | null;
  description: string;
  status: RequestStatus;
  service: { name: string } | null;
  serviceOrder?: ServiceOrderSummary | null;
  customer: { id: string; name: string; email: string; phone: string | null } | null;
  project?: { id: string; reference: string } | null;
  assigneeId?: string | null;
  assignee?: { name: string } | null;
  history: { id: string; fromStatus: RequestStatus | null; toStatus: RequestStatus; actor: { name: string; email: string } | null; note: string | null; createdAt: Date }[];
  createdAt: Date;
  updatedAt: Date;
};
type Project = {
  id: string; reference: string; name: string; status: string; customerId: string | null; city: string | null; notes: string | null;
  customer?: { name: string; phone: string | null; email: string } | null; request?: { reference: string } | null; quotations?: { number: string; status: string }[];
  items: { id: string; quantity: number; product: { name: string } | null; service: { name: string } | null }[] };

const projectWords = {
  uz: { statusNote: "Holatga izoh (mijozga ko‘rinadi)", fromRequest: "ariza", details: "Batafsil", noAccess: "Sizda bu bo‘limga ruxsat yo‘q.", openProject: "Loyiha ochish", toQuotes: "Takliflarga o‘tish", noQuotes: "Qabul qilingan taklif yo‘q.", noServices: "Hali xizmat yo‘q. “Xizmat qo‘shish” orqali qo‘shing: ular xizmatlar sahifasida va xizmatlar savatida chiqadi." },
  ru: { statusNote: "Комментарий к статусу (видит клиент)", fromRequest: "заявка", details: "Подробнее", noAccess: "У вас нет доступа к этому разделу.", openProject: "Открыть проект", toQuotes: "К предложениям", noQuotes: "Принятых предложений нет.", noServices: "Услуг пока нет. Добавьте их через «Добавить услугу»: они появятся на странице услуг и в корзине услуг." },
  en: { statusNote: "Status note (the customer sees it)", fromRequest: "request", details: "Details", noAccess: "You do not have access to this section.", openProject: "Open a project", toQuotes: "Go to quotes", noQuotes: "No accepted quotes yet.", noServices: "No services yet. Add them with “Add service”: they appear on the Services page and in the services cart." }
} as const;

const serviceWords = {
  uz: { sortOrder: "Tartib (kichigi oldin)", seoPath: "SEO sahifa (ixtiyoriy)", active: "Faol: saytda va savatda ko‘rinadi", inactive: "nofaol", translations: "Ruscha va inglizcha matn", nameRu: "Nomi (rus)", nameEn: "Nomi (ingl)", descriptionRu: "Tavsif (rus)", descriptionEn: "Tavsif (ingl)" },
  ru: { sortOrder: "Порядок (меньше — выше)", seoPath: "SEO-страница (необязательно)", active: "Активна: видна на сайте и в корзине", inactive: "неактивна", translations: "Тексты на русском и английском", nameRu: "Название (рус)", nameEn: "Название (англ)", descriptionRu: "Описание (рус)", descriptionEn: "Описание (англ)" },
  en: { sortOrder: "Order (lower first)", seoPath: "SEO page (optional)", active: "Active: shown on the site and in the cart", inactive: "inactive", translations: "Russian and English text", nameRu: "Name (Russian)", nameEn: "Name (English)", descriptionRu: "Description (Russian)", descriptionEn: "Description (English)" }
} as const;

/** A short empty state: an icon, one line and, when useful, one button. */
function AdminEmpty({ icon, text, action }: { icon: IconName; text: string; action?: { href: string; label: string } }) {
  return <div className="admin-empty"><span className="admin-empty-icon" aria-hidden="true"><UiIcon name={icon} size={18} /></span><p>{text}</p>{action && <Link className="button secondary small" href={action.href}>{action.label}</Link>}</div>;
}

type Article = { id: string; title: string; excerpt: string; content: string; status: string; publishedAt: Date | null; media: unknown };
type Notice = { id: string; event: string; status: string; createdAt: Date };
type AcceptedQuote = { id: string; number: string; currency: string; project: { name: string }; invoices: { id: string; number: string; status: string }[] };
type PendingPayment = { id: string; amountMinor: number; currency: string; method: string; reference: string; proofMediaId?: string | null; invoice: { id: string; number: string; currency: string } };
type Plan = { id: string; name: string; interval: string; priceMinor: number | null; currency: string; trialDays: number; active: boolean; features: string[] };
type ManagedUser = { id: string; name: string; email: string; role: "CUSTOMER" | "STAFF" | "ADMIN" | "FOUNDER"; active: boolean; permissions: string[] };
type AdminSection = "requests" | "projects" | "services" | "products" | "news" | "company" | "users" | "invoices" | "subscriptions" | "payments" | "content" | "learning" | "portfolio" | "wallet" | "system";
const sectionModules: Record<AdminSection, AdminModule> = {
  requests: "REQUESTS", projects: "PROJECTS", services: "SERVICES", products: "PRODUCTS", news: "NEWS",
  company: "COMPANY", users: "USERS", invoices: "PAYMENTS", subscriptions: "SUBSCRIPTIONS", payments: "PAYMENTS",
  content: "CONTENT", learning: "CONTENT", portfolio: "PORTFOLIO", wallet: "WALLET", system: "SYSTEM"
};
const requestStatuses: RequestStatus[] = ["NEW", "UNDER_REVIEW", "CONTACTED", "INSPECTION_REQUIRED", "QUOTATION_SENT", "APPROVED", "IN_PROGRESS", "COMPLETED", "REJECTED", "CANCELLED"];
const activeRequestStatuses: RequestStatus[] = ["UNDER_REVIEW", "CONTACTED", "INSPECTION_REQUIRED", "QUOTATION_SENT", "APPROVED", "IN_PROGRESS"];
const closedRequestStatuses: RequestStatus[] = ["REJECTED", "CANCELLED"];
const requestStatusLabelKeys: Record<RequestStatus, MessageKey> = {
  NEW: "requestStatusNew",
  UNDER_REVIEW: "requestStatusReview",
  CONTACTED: "requestStatusContacted",
  INSPECTION_REQUIRED: "requestStatusInspection",
  QUOTATION_SENT: "requestStatusQuotation",
  APPROVED: "requestStatusApproved",
  IN_PROGRESS: "requestStatusInProgress",
  COMPLETED: "requestStatusCompleted",
  REJECTED: "requestStatusRejected",
  CANCELLED: "requestStatusCancelled"
};
const publicationLabelKeys: Record<string, MessageKey> = { PUBLISHED: "publish", DRAFT: "draft", ARCHIVED: "archived" };
const pricingLabelKeys: Record<string, MessageKey> = { QUOTE: "quoteBased", ONE_TIME: "oneTime", MONTHLY: "monthly", ANNUAL: "annual" };
const notificationEventLabels: Record<string, string> = {
  ORDER_RECEIVED: "Yangi buyurtma", ORDER_STATUS_CHANGED: "Buyurtma holati o‘zgardi", SUPPORT_MESSAGE_RECEIVED: "Yangi xabar",
  REQUEST_RECEIVED: "Yangi ariza", QUOTE_ISSUED: "Taklif yuborildi", PAYMENT_SUBMITTED: "To‘lov yuborildi"
};
/** The older backgrounds and fonts: they show while the original look is chosen above. */
const designGridTitle = { uz: "Asl ko‘rinish uchun fon va shrift", ru: "Фон и шрифт для исходного вида", en: "Background and font for the original look" };
const designOptions: { id: SiteDesign; name: string; font: string }[] = [
  { id: "liquid", name: "Liquid Glass", font: "System UI" },
  { id: "midnight", name: "Midnight", font: "DM Sans · Manrope" },
  { id: "ocean", name: "Ocean", font: "Outfit" },
  { id: "forest", name: "Forest", font: "IBM Plex Sans" },
  { id: "ember", name: "Ember", font: "Space Grotesk" },
  { id: "violet", name: "Violet", font: "Space Grotesk · DM Sans" },
  { id: "editorial", name: "Editorial", font: "Playfair Display · DM Sans" },
  { id: "terminal", name: "Terminal", font: "JetBrains Mono" }
];

function priceFromForm(data: FormData, field: string) {
  const value = parseMajorPrice(String(data.get(field) ?? ""));
  if (value !== null && !Number.isSafeInteger(value)) throw new Error("Narxni to‘g‘ri kiriting, masalan 1250000 yoki 19.99.");
  return value;
}

export function AdminWorkspace({ overview, newOrderCount, pendingShopCount = 0, services, requests: initialRequests, requestStats, requestTotal, productCategories, articles, settings, notifications, projects, quotations, pendingPayments, plans, users, siteBlocks, portfolioPosts, walletRequests, metrics, role, permissions, actorId, section }: {
  overview: AdminOverviewData;
  newOrderCount: number;
  pendingShopCount?: number;
  services: Service[];
  requests: RequestRecord[];
  requestStats: Partial<Record<RequestStatus, number>>;
  requestTotal: number;
  productCategories: AdminCategory[];
  articles: Article[];
  settings: Record<string, string>;
  notifications: Notice[];
  projects: Project[];
  quotations: AcceptedQuote[];
  pendingPayments: PendingPayment[];
  plans: Plan[];
  users: ManagedUser[];
  siteBlocks: SiteBlockRecord[];
  portfolioPosts: { id: string; slug: string; title: string; description: string; media: unknown; published: boolean }[];
  walletRequests: { id: string; kind: string; amountMinor: number; reference: string | null; details: string | null; proofMediaId: string | null; createdAt: Date; user: { name: string; email: string; walletBalanceMinor: number } }[];
  metrics: { users: number; projects: number; invoices: number };
  role: "FOUNDER" | "ADMIN" | "STAFF";
  permissions: string[];
  actorId: string;
  /** The ?section= of the address; none shows the overview. */
  section?: string | null;
}) {
  const router = useRouter();
  const { t, locale } = useSitePreferences();
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [editingService, setEditingService] = useState<Service | null>(null);
  const [serviceMedia, setServiceMedia] = useState<string[]>([]);
  const [editingArticle, setEditingArticle] = useState<Article | null>(null);
  const [articleMedia, setArticleMedia] = useState<string[]>([]);
  const [editingPlan, setEditingPlan] = useState<Plan | null>(null);
  const serviceEditorRef = useRef<HTMLDetailsElement>(null);
  const articleEditorRef = useRef<HTMLDetailsElement>(null);
  const planEditorRef = useRef<HTMLDetailsElement>(null);
  // The section comes from the address (/admin?section=payments): each has its own URL and the side menu marks it.
  const activeSection = section && section in sectionModules ? section as AdminSection : null;
  const [requestFilter, setRequestFilter] = useState("");
  const [requestSearch, setRequestSearch] = useState("");
  const [additionalRequests, setAdditionalRequests] = useState<RequestRecord[]>([]);
  const [loadingMoreRequests, setLoadingMoreRequests] = useState(false);
  const requests = useMemo(() => {
    const unique = new Map(initialRequests.map((request) => [request.id, request]));
    for (const request of additionalRequests) {
      if (!unique.has(request.id)) unique.set(request.id, request);
    }
    return [...unique.values()];
  }, [initialRequests, additionalRequests]);
  const isPrivileged = role === "FOUNDER" || role === "ADMIN";
  const canProjects = isPrivileged || permissions.includes("PROJECTS");
  const canPayments = isPrivileged || permissions.includes("PAYMENTS");
  const availableSections = useMemo(() => (Object.keys(sectionModules) as AdminSection[]).filter((section) =>
    isPrivileged ? true : section !== "users" && permissions.includes(sectionModules[section])
  ), [isPrivileged, permissions]);
  const selectedSection = activeSection;
  const showOverview = !activeSection;
  // A section this person may not open (an old link, a changed permission) says so instead of showing empty lists.
  const forbidden = activeSection !== null && !availableSections.includes(activeSection);
  const pw = projectWords[locale];
  const sc = serviceWords[locale];
  const filteredRequests = useMemo(() => {
    const query = requestSearch.trim().toLocaleLowerCase();
    return requests.filter((request) => {
      const statusMatches = !requestFilter
        || (requestFilter === "ACTIVE" && activeRequestStatuses.includes(request.status))
        || (requestFilter === "CLOSED" && closedRequestStatuses.includes(request.status))
        || (requestFilter === "MINE" && request.assigneeId === actorId)
        || requestFilter === request.status;
      const searchable = [
        request.reference, request.name, request.phone, request.email, request.organizationName,
        request.city, request.location, request.description, request.service?.name
      ].filter(Boolean).join(" ").toLocaleLowerCase();
      return statusMatches && (!query || searchable.includes(query));
    });
  }, [requests, requestFilter, requestSearch]);

  async function post(path: string, body: unknown) {
    const response = await fetch(path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body)
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error ?? t("requestFailed"));
    return result;
  }

  async function saveService(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true); setError(""); setNotice("");
    const form = event.currentTarget;
    const data = new FormData(form);
    try {
      const body = {
        name: data.get("name"),
        description: data.get("description"),
        icon: data.get("icon") || "IT",
        pricingType: data.get("pricingType"),
        startingPriceMinor: priceFromForm(data, "startingPrice"),
        currency: data.get("currency"),
        status: data.get("status"),
        availability: data.get("status") !== "ARCHIVED" && data.get("availability") === "on",
        media: serviceMedia,
        sortOrder: Math.max(0, Math.min(9999, Math.round(Number(data.get("sortOrder") || 100)) || 0)),
        seoPath: String(data.get("seoPath") ?? "").trim() || null,
        translations: {
          ru: { name: String(data.get("nameRu") ?? "").trim(), description: String(data.get("descriptionRu") ?? "").trim() },
          en: { name: String(data.get("nameEn") ?? "").trim(), description: String(data.get("descriptionEn") ?? "").trim() }
        }
      };
      if (editingService) {
        const response = await fetch(`/api/services/${editingService.id}`, {
          method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body)
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error ?? t("requestFailed"));
      } else {
        await post("/api/services", body);
      }
      setEditingService(null); setServiceMedia([]); form.reset(); if (serviceEditorRef.current) serviceEditorRef.current.open = false; setNotice(editingService ? t("save") : t("addService")); router.refresh();
    } catch (issue) { setError(issue instanceof Error ? issue.message : t("requestFailed")); }
    finally { setBusy(false); }
  }

  async function savePlan(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true); setError(""); setNotice("");
    const form = event.currentTarget;
    const data = new FormData(form);
    try {
      const body = {
        name: data.get("name"), interval: data.get("interval"),
        priceMinor: priceFromForm(data, "price"),
        currency: data.get("currency"), trialDays: Number(data.get("trialDays")),
        features: String(data.get("features") ?? "").split(",").map((value) => value.trim()).filter(Boolean)
      };
      if (editingPlan) {
        const response = await fetch(`/api/subscription-plans/${editingPlan.id}`, {
          method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body)
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error ?? t("requestFailed"));
      } else {
        await post("/api/subscription-plans", body);
      }
      setEditingPlan(null); form.reset(); if (planEditorRef.current) planEditorRef.current.open = false; setNotice(editingPlan ? t("save") : t("addPlan")); router.refresh();
    } catch (issue) { setError(issue instanceof Error ? issue.message : t("requestFailed")); }
    finally { setBusy(false); }
  }

  async function togglePlan(plan: Plan) {
    setBusy(true); setError(""); setNotice("");
    try {
      const response = await fetch(`/api/subscription-plans/${plan.id}`, {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ active: !plan.active })
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? t("requestFailed"));
      setNotice(t("save")); router.refresh();
    } catch (issue) { setError(issue instanceof Error ? issue.message : t("requestFailed")); }
    finally { setBusy(false); }
  }

  async function saveArticle(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true); setError(""); setNotice("");
    const form = event.currentTarget;
    const data = new FormData(form);
    const body = {
      title: data.get("title"), excerpt: data.get("excerpt"),
      content: data.get("content"), status: data.get("status"), media: articleMedia
    };
    try {
      if (editingArticle) {
        const response = await fetch(`/api/news/${editingArticle.id}`, {
          method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body)
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error ?? t("requestFailed"));
        setNotice(t("save"));
      } else {
        await post("/api/news", body);
        setNotice(t("save"));
      }
      setEditingArticle(null); setArticleMedia([]); form.reset(); if (articleEditorRef.current) articleEditorRef.current.open = false; router.refresh();
    } catch (issue) { setError(issue instanceof Error ? issue.message : t("requestFailed")); }
    finally { setBusy(false); }
  }

  async function archiveRecord(path: string, label: string) {
    if (!window.confirm(`${label}: ${t("archive")}?`)) return;
    const response = await fetch(path, { method: "DELETE" });
    const result = await response.json();
    if (!response.ok) { setError(result.error ?? t("requestFailed")); return; }
    setNotice(`${label}: ${t("archive")}`);
    router.refresh();
  }

  async function updateSettings(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true); setError(""); setNotice("");
    const data = Object.fromEntries(new FormData(event.currentTarget));
    try {
      const response = await fetch("/api/admin/settings", {
        method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data)
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? t("requestFailed"));
      if (isSiteDesign(result.settings?.siteDesign)) document.documentElement.dataset.design = result.settings.siteDesign;
      if (typeof data.siteTheme === "string") {
        const theme = parseSiteTheme(data.siteTheme);
        announceSavedTheme(theme ? themeCode(theme) : "");
      }
      setNotice(t("saveSettings"));
    } catch (issue) { setError(issue instanceof Error ? issue.message : t("requestFailed")); }
    finally { setBusy(false); }
  }

  async function changeRequest(id: string, status: RequestStatus) {
    setError(""); setNotice("");
    // The note next to the status list goes into the request's history, which the customer sees.
    const noteField = document.getElementById(`request-note-${id}`) as HTMLInputElement | null;
    const note = noteField?.value.trim() || undefined;
    try {
      const response = await fetch(`/api/requests/${id}`, {
        method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status, note })
      });
      if (response.ok && noteField) noteField.value = "";
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? t("requestFailed"));
      setNotice(t("statusUpdated")); router.refresh();
    } catch (issue) { setError(issue instanceof Error ? issue.message : t("requestFailed")); }
  }

  async function loadMoreRequests() {
    const cursor = requests.at(-1)?.id;
    if (!cursor || loadingMoreRequests) return;
    setLoadingMoreRequests(true);
    setError("");
    try {
      const response = await fetch(`/api/requests?cursor=${encodeURIComponent(cursor)}`, { cache: "no-store" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? t("requestFailed"));
      if (!Array.isArray(result.requests)) throw new Error(t("requestFailed"));
      setAdditionalRequests((current) => [...current, ...result.requests as RequestRecord[]]);
    } catch (issue) {
      setError(issue instanceof Error ? issue.message : t("requestFailed"));
    } finally {
      setLoadingMoreRequests(false);
    }
  }

  async function archiveService(id: string) {
    if (!window.confirm(t("archive") + "?")) return;
    const response = await fetch(`/api/services/${id}`, { method: "DELETE" });
    const result = await response.json();
    if (!response.ok) { setError(result.error ?? t("requestFailed")); return; }
    router.refresh();
  }

  async function reviewPayment(id: string, status: "VERIFIED" | "REJECTED") {
    setError(""); setNotice("");
    try {
      const response = await fetch(`/api/payments/${id}`, {
        method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status })
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? t("requestFailed"));
      setNotice(status === "VERIFIED" ? t("approved") : t("reject"));
      router.refresh();
    } catch (issue) { setError(issue instanceof Error ? issue.message : t("requestFailed")); }
  }

  return (
    <div className="admin-section-content">
      <ToastMessage message={error || notice} variant={error ? "error" : "success"} />
        {showOverview && <AdminOverview data={overview} onOpen={section => router.push(`/admin?section=${section}`)} />}
        {forbidden && <AdminEmpty icon="shield" text={pw.noAccess} />}
        <div className="admin-section-stack" hidden={showOverview || forbidden}>
        {availableSections.includes("services") && <section className={`panel-card admin-panel-section ${selectedSection === "services" ? "active" : ""}`}>
          <details className="admin-editor-accordion" ref={serviceEditorRef}>
            <summary>{editingService ? `${t("edit")} · ${editingService.name}` : t("addService")}</summary>
            <form className="form" key={editingService?.id ?? "new-service"} onSubmit={saveService}>
            <div className="form-row">
              <div className="field"><label>{t("formName")}</label><input name="name" defaultValue={editingService?.name ?? ""} required minLength={2} maxLength={120} /></div>
              <div className="field"><label>{t("iconOptional")}</label><input name="icon" defaultValue={editingService?.icon ?? "IT"} maxLength={12} /></div>
            </div>
            <div className="field"><label>{t("description")}</label><textarea name="description" defaultValue={editingService?.description ?? ""} required minLength={5} maxLength={5000} /></div>
            <MediaUploader scope="SERVICES" value={serviceMedia} onChange={setServiceMedia} />
            <div className="form-row">
              <div className="field"><label>{t("priceModel")}</label><select name="pricingType" defaultValue={editingService?.pricingType ?? "QUOTE"}><option value="QUOTE">{t("quoteBased")}</option><option value="ONE_TIME">{t("oneTime")}</option><option value="MONTHLY">{t("monthly")}</option><option value="ANNUAL">{t("annual")}</option></select></div>
              <div className="field"><label>{t("publicationStatus")}</label><select name="status" defaultValue={editingService?.status ?? "PUBLISHED"}><option value="PUBLISHED">{t("publish")}</option><option value="DRAFT">{t("draft")}</option><option value="ARCHIVED">{t("archived")}</option></select></div>
            </div>
            <div className="form-row"><div className="field"><label>{t("optionalPriceMinor")}</label><input name="startingPrice" inputMode="decimal" autoComplete="off" defaultValue={minorToMajorInput(editingService?.startingPriceMinor)} placeholder="100000" /></div><div className="field"><label>{t("currency")}</label><input name="currency" defaultValue={editingService?.currency ?? "UZS"} minLength={3} maxLength={3} required /></div></div>
            <div className="form-row">
              <div className="field"><label>{sc.sortOrder}</label><input name="sortOrder" type="number" min={0} max={9999} defaultValue={editingService?.sortOrder ?? 100} /></div>
              <div className="field"><label>{sc.seoPath}</label><input name="seoPath" defaultValue={editingService?.seoPath ?? ""} placeholder="/xizmat/..." maxLength={200} pattern="/[a-z0-9/-]*" /></div>
            </div>
            <label className="checkline"><input type="checkbox" name="availability" defaultChecked={editingService?.availability ?? true} /> {sc.active}</label>
            <details className="admin-records-accordion"><summary>{sc.translations}</summary>
              <div className="form-row">
                <div className="field"><label>{sc.nameRu}</label><input name="nameRu" maxLength={120} defaultValue={serviceTranslation(editingService?.translations, "ru", "name")} /></div>
                <div className="field"><label>{sc.nameEn}</label><input name="nameEn" maxLength={120} defaultValue={serviceTranslation(editingService?.translations, "en", "name")} /></div>
              </div>
              <div className="field"><label>{sc.descriptionRu}</label><textarea name="descriptionRu" maxLength={5000} defaultValue={serviceTranslation(editingService?.translations, "ru", "description")} /></div>
              <div className="field"><label>{sc.descriptionEn}</label><textarea name="descriptionEn" maxLength={5000} defaultValue={serviceTranslation(editingService?.translations, "en", "description")} /></div>
            </details>
              <div className="hero-actions"><button className="button" disabled={busy}>{editingService ? t("save") : t("addService")}</button>{editingService && <button className="button ghost" type="button" onClick={() => { setEditingService(null); setServiceMedia([]); if (serviceEditorRef.current) serviceEditorRef.current.open = false; }}>{t("cancel")}</button>}</div>
            </form>
          </details>
          {services.length === 0 && <AdminEmpty icon="toolbox" text={pw.noServices} />}
          <details className="admin-records-accordion" hidden={services.length === 0}>
            <summary>{t("serviceCatalog")} · {services.length}</summary>
            <div className="list">{services.map((service) => (
              <div className="list-row" key={service.id}>
                <div><strong>{service.name}</strong><p>#{service.sortOrder} · {t(publicationLabelKeys[service.status] ?? "draft")} · {t(pricingLabelKeys[service.pricingType] ?? "quoteBased")}{service.startingPriceMinor != null ? ` · ${minorToMajorInput(service.startingPriceMinor)} ${service.currency}` : ""}{!service.availability ? ` · ${sc.inactive}` : ""}</p><MediaGallery media={service.media} title={service.name} /></div>
                <div className="hero-actions"><button className="button secondary small" onClick={() => { setEditingService(service); setServiceMedia(Array.isArray(service.media) ? service.media.filter((id): id is string => typeof id === "string") : []); if (serviceEditorRef.current) serviceEditorRef.current.open = true; }}>{t("edit")}</button>{service.status !== "ARCHIVED" && <button className="button danger small" onClick={() => archiveService(service.id)}>{t("archive")}</button>}</div>
              </div>
            ))}</div>
          </details>
        </section>}

        {availableSections.includes("products") && selectedSection === "products" && <AdminProductManager categories={productCategories} />}

        {availableSections.includes("learning") && <div className={`admin-panel-section ${selectedSection === "learning" ? "active" : ""}`}><DesktopOnlyNote path="/admin?section=learning" /><LearningContentManager /></div>}

        {availableSections.includes("news") && <section className={`panel-card admin-panel-section ${selectedSection === "news" ? "active" : ""}`}>
          <details className="admin-editor-accordion" ref={articleEditorRef}>
            <summary>{editingArticle ? `${t("edit")} · ${editingArticle.title}` : t("news")}</summary>
            <form className="form" key={editingArticle?.id ?? "new-article"} onSubmit={saveArticle}>
            <div className="field"><label>{t("articleTitle")}</label><input name="title" minLength={3} maxLength={180} defaultValue={editingArticle?.title ?? ""} required /></div>
            <div className="field"><label>{t("articleExcerpt")}</label><textarea name="excerpt" minLength={5} maxLength={500} defaultValue={editingArticle?.excerpt ?? ""} required /></div>
            <div className="field"><label>{t("articleContent")}</label><textarea name="content" minLength={20} maxLength={20000} defaultValue={editingArticle?.content ?? ""} required /></div>
            <MediaUploader scope="NEWS" value={articleMedia} onChange={setArticleMedia} />
            <div className="field"><label>{t("status")}</label><select name="status" defaultValue={editingArticle?.status ?? "DRAFT"}><option value="DRAFT">{t("draft")}</option><option value="PUBLISHED">{t("publish")}</option><option value="ARCHIVED">{t("archived")}</option></select></div>
              <div className="hero-actions"><button className="button" disabled={busy}>{editingArticle ? t("save") : t("news")}</button>{editingArticle && <button className="button ghost" type="button" onClick={() => { setEditingArticle(null); setArticleMedia([]); if (articleEditorRef.current) articleEditorRef.current.open = false; }}>{t("cancel")}</button>}</div>
            </form>
          </details>
          <details className="admin-records-accordion">
            <summary>{t("newsCms")} · {articles.length}</summary>
            <div className="list">{articles.map((article) => <div className="list-row" key={article.id}>
            <div><strong>{article.title}</strong><p>{t(publicationLabelKeys[article.status] ?? "draft")} · {article.publishedAt ? formatDate(article.publishedAt) : t("notPublished")}</p><MediaGallery media={article.media} title={article.title} /></div>
            <div className="hero-actions"><button className="button secondary small" onClick={() => { setEditingArticle(article); setArticleMedia(Array.isArray(article.media) ? article.media.filter((id): id is string => typeof id === "string") : []); if (articleEditorRef.current) articleEditorRef.current.open = true; }}>{t("edit")}</button>{article.status !== "ARCHIVED" && <button className="button danger small" onClick={() => archiveRecord(`/api/news/${article.id}`, "News")}>{t("archive")}</button>}</div>
          </div>)}</div>
          </details>
        </section>}

        {availableSections.includes("requests") && <section className={`panel-card admin-panel-section ${selectedSection === "requests" ? "active" : ""}`}>
          <div className="request-status-grid">
            {[
              ["NEW", t("newRequests"), requestStats.NEW ?? 0],
              ["ACTIVE", t("activeRequests"), activeRequestStatuses.reduce((total, status) => total + (requestStats[status] ?? 0), 0)],
              ["COMPLETED", t("completedRequests"), requestStats.COMPLETED ?? 0],
              ["CLOSED", t("closedRequests"), closedRequestStatuses.reduce((total, status) => total + (requestStats[status] ?? 0), 0)],
              // The requests this staff member looks after (among the loaded ones).
              ["MINE", mineWords[locale], requests.filter(request => request.assigneeId === actorId).length]
            ].map(([status, label, count]) => <button className={`request-status-tile ${requestFilter === status ? "active" : ""}`} type="button" key={String(status)} onClick={() => setRequestFilter(requestFilter === status ? "" : String(status))}><span>{label}</span><strong>{count}</strong></button>)}
          </div>
          <div className="request-filter-bar">
            <label className="field request-search-field">{t("searchRequests")}<input type="search" value={requestSearch} onChange={(event) => setRequestSearch(event.target.value)} placeholder={t("requestSearchPlaceholder")} /></label>
            <label className="field">{t("filterRequestStatus")}<select value={requestFilter && requestFilter !== "ACTIVE" && requestFilter !== "CLOSED" ? requestFilter : ""} onChange={(event) => setRequestFilter(event.target.value)}><option value="">{t("anyRequestStatus")}</option>{requestStatuses.map((status) => <option key={status} value={status}>{t(requestStatusLabelKeys[status])}</option>)}</select></label>
            {(requestFilter || requestSearch) && <button className="button ghost small" type="button" onClick={() => { setRequestFilter(""); setRequestSearch(""); }}>{t("clearRequestFilters")}</button>}
          </div>
          <h3>{t("allRequests")} · {filteredRequests.length} / {requestTotal}</h3>
          {requests.length ? filteredRequests.length ? <div className="admin-request-list">{filteredRequests.map((request) => {
            const allowedTransitions = requestStatuses.filter((status) => canTransitionRequest(request.status, status, false));
            return <article className="admin-request-card" key={request.id}>
              <div className="admin-request-line">
                <span className="admin-request-ref" title={request.reference}>{shortReference(request.reference)}</span>
                {request.assignee && <span className="admin-request-assignee">{request.assignee.name}</span>}
                <strong className="admin-request-name">{request.name}</strong>
                <span className="admin-request-service">{request.service?.name ?? t("advice")}</span>
                <span className={`status ${request.status}`}>{t(requestStatusLabelKeys[request.status])}</span>
                <time className="admin-request-date" dateTime={new Date(request.createdAt).toISOString()}>{formatDate(request.createdAt)}</time>
                <a className="button secondary small" href={`tel:${request.phone.replace(/[^\d+]/g, "")}`}>{t("callCustomer")}</a>
              </div>
              <details className="admin-request-details">
                <summary>{pw.details}</summary>
              <p className="admin-request-description">{request.description}</p>
              <div className="admin-request-contact">
                <span>{request.phone}</span>
                {request.email && <span>{request.email}</span>}
                {request.organizationName && <span>{request.organizationName}</span>}
                {request.city && <span>{request.city}</span>}
              </div>
              <div className="admin-request-actions">
                {request.email && <a className="button secondary small" href={`mailto:${request.email}`}>{t("emailCustomer")}</a>}
                <label className="field small">{projectWords[locale].statusNote}<input id={`request-note-${request.id}`} maxLength={1000} /></label>
                {canProjects && <OpenProjectButton requestId={request.id} project={request.project ?? null} guest={!request.customer} />}
                <label className="field small">{t("status")}<select disabled={!allowedTransitions.length || busy} aria-label={`${request.reference} ${t("status")}`} defaultValue="" onChange={(event) => { const nextStatus = event.currentTarget.value as RequestStatus | ""; event.currentTarget.value = ""; if (nextStatus) void changeRequest(request.id, nextStatus); }}><option value="">{allowedTransitions.length ? t("change") : t(requestStatusLabelKeys[request.status])}</option>{allowedTransitions.map((status) => <option key={status} value={status}>{t(requestStatusLabelKeys[status])}</option>)}</select></label>
              </div>
                <AssignControl kind="request" id={request.id} assigneeId={request.assigneeId ?? null} />
                {request.serviceOrder && <ServiceOrderPanel order={request.serviceOrder} canManage={canPayments} />}
                <RequestNotes requestId={request.id} />
                <div className="admin-request-details-grid">
                  <p><strong>{t("requestLocation")}:</strong> {[request.city, request.location].filter(Boolean).length
                    // The address opens in a map app on the phone.
                    ? <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([request.location, request.city].filter(Boolean).join(", "))}`} target="_blank" rel="noreferrer">{[request.city, request.location].filter(Boolean).join(" · ")}</a>
                    : "—"}</p>
                  <p><strong>{t("requestBudget")}:</strong> {request.budgetRange || "—"}</p>
                  <p><strong>{t("requestContactTime")}:</strong> {request.preferredContactTime || "—"}</p>
                  <p><strong>{t("requestCreatedAt")}:</strong> {formatDateTime(request.createdAt)}</p>
                  <p><strong>{t("requestUpdatedAt")}:</strong> {formatDateTime(request.updatedAt)}</p>
                  <p><strong>{t("requestAccount")}:</strong> {request.customer?.email ?? t("guestRequest")}</p>
                </div>
                <h4>{t("requestHistory")}</h4>
                {request.history.length ? <ol className="admin-request-history">{request.history.map((item) => <li key={item.id}>
                  <span>{item.fromStatus ? `${t(requestStatusLabelKeys[item.fromStatus])} → ` : ""}{t(requestStatusLabelKeys[item.toStatus])}</span>
                  <small>{formatDateTime(item.createdAt)} · {item.actor?.name ?? "Mijoz"}</small>
                  {item.note && <p>{item.note}</p>}
                </li>)}</ol> : <p className="muted">{t("noRequests")}</p>}
              </details>
            </article>;
          })}</div> : <AdminEmpty icon="clipboard" text={t("noRequestMatches")} /> : <AdminEmpty icon="clipboard" text={t("noRequests")} />}
          {requests.length < requestTotal && <button className="button secondary request-load-more" type="button" disabled={loadingMoreRequests} onClick={() => void loadMoreRequests()}>{loadingMoreRequests ? t("loading") : t("requestLoadMore")} · {requests.length}/{requestTotal}</button>}
        </section>}

        {availableSections.includes("company") && <section className={`panel-card admin-panel-section ${selectedSection === "company" ? "active" : ""}`}>
          <details className="admin-editor-accordion">
            <summary>{t("edit")} · {t("companyInformation")}</summary>
            <form className="form" onSubmit={updateSettings}>
              <div className="field"><label>{t("companyName")}</label><input name="companyName" defaultValue={settings.companyName ?? "Tecsecure"} maxLength={120} required /></div>
              <div className="form-row"><div className="field"><label>{t("phone")}</label><input name="phone" defaultValue={settings.phone ?? ""} maxLength={120} placeholder="+998...; +998..." /></div><div className="field"><label>{t("email")}</label><input name="email" type="email" defaultValue={settings.email ?? ""} maxLength={254} /></div></div>
              <div className="form-row"><div className="field"><label>{t("telegramHandle")}</label><input name="telegram" defaultValue={settings.telegram ?? ""} placeholder="@username" maxLength={80} /></div><div className="field"><label>{t("instagramHandle")}</label><input name="instagram" defaultValue={settings.instagram ?? ""} placeholder="@username" maxLength={80} /></div></div>
              <div className="field"><label>{t("address")}</label><input name="address" defaultValue={settings.address ?? ""} maxLength={300} /></div>
              <h3>{siteCopy[locale].admin.card}</h3>
              <p className="small muted">{siteCopy[locale].admin.cardHint}</p>
              <div className="form-row">
                <div className="field"><label>{siteCopy[locale].admin.cardNumber}</label><input name="paymentCardNumber" inputMode="numeric" defaultValue={settings.paymentCardNumber ?? ""} maxLength={23} pattern="[0-9 ]*" placeholder="8600 0000 0000 0000" /></div>
                <div className="field"><label>{siteCopy[locale].admin.cardHolder}</label><input name="paymentCardHolder" defaultValue={settings.paymentCardHolder ?? ""} maxLength={80} /></div>
              </div>
              <div className="field"><label>{siteCopy[locale].admin.cardBank}</label><input name="paymentCardBank" defaultValue={settings.paymentCardBank ?? ""} maxLength={60} /></div>
              <h3>{growthCopy[locale].requisites.title}</h3>
              <p className="small muted">{growthCopy[locale].requisites.hint}</p>
              <div className="field"><label>{growthCopy[locale].requisites.name}</label><input name="legalName" defaultValue={settings.legalName ?? ""} maxLength={160} /></div>
              <div className="form-row">
                <div className="field"><label>{growthCopy[locale].requisites.tin}</label><input name="legalTin" inputMode="numeric" defaultValue={settings.legalTin ?? ""} pattern="[0-9]{9}" maxLength={9} /></div>
                <div className="field"><label>{growthCopy[locale].requisites.mfo}</label><input name="bankMfo" inputMode="numeric" defaultValue={settings.bankMfo ?? ""} pattern="[0-9]{5}" maxLength={5} /></div>
              </div>
              <div className="form-row">
                <div className="field"><label>{growthCopy[locale].requisites.bank}</label><input name="bankName" defaultValue={settings.bankName ?? ""} maxLength={120} /></div>
                <div className="field"><label>{growthCopy[locale].requisites.account}</label><input name="bankAccount" inputMode="numeric" defaultValue={settings.bankAccount ?? ""} pattern="[0-9 ]*" maxLength={30} /></div>
              </div>
              <div className="field"><label>{growthCopy[locale].requisites.address}</label><input name="legalAddress" defaultValue={settings.legalAddress ?? ""} maxLength={300} /></div>
              <p className="small muted">{t("providerNotice")}</p>
              <button className="button" disabled={busy}>{t("saveSettings")}</button>
            </form>
          </details>
          <AdminDeliverySettings />
          <AdminPromoSettings />
          <details className="admin-records-accordion">
            <summary>{t("siteAppearance")}</summary>
            <section className="site-appearance"><AdminThemePicker saved={settings.siteTheme} busy={busy} onSubmit={updateSettings} /></section>
            <section className="site-appearance">
            <h3>{designGridTitle[locale]}</h3>
            <p className="small muted">{t("siteAppearanceHint")}</p>
            <form className="site-design-grid" onSubmit={updateSettings}>
              {designOptions.map(({ id, name, font }) => (
                <label className="site-design-option" key={id}>
                  <input className="sr-only" type="radio" name="siteDesign" value={id} defaultChecked={(isSiteDesign(settings.siteDesign) ? settings.siteDesign : "liquid") === id} />
                  <span className={`site-design-preview site-design-preview-${id}`} aria-hidden="true">
                    <span className="site-design-preview-top"><i /><i /><i /></span>
                    <span className="site-design-preview-line" />
                    <span className="site-design-preview-line short" />
                  </span>
                  <span className="site-design-option-title">{name}</span>
                  <span className="site-design-option-font">{font}</span>
                </label>
              ))}
              <button className="button site-design-save" disabled={busy}>{t("saveSettings")}</button>
            </form>
            </section>
          </details>
          <details className="admin-records-accordion">
            <summary>{t("notifications")} · {notifications.length}</summary>
            {notifications.length ? <div className="list">{notifications.map((item) => <div className="list-row" key={item.id}><span>{notificationEventLabels[item.event] ?? item.event}</span><span className={`status ${item.status}`}>{item.status === "DELIVERED" ? t("approved") : item.status}</span><span className="small muted">{formatDateTime(item.createdAt)}</span></div>)}</div> : <p className="muted" style={{ padding: 14 }}>{t("noNotifications")}</p>}
          </details>
        </section>}

        {availableSections.includes("projects") && <section className={`panel-card admin-panel-section ${selectedSection === "projects" ? "active" : ""}`}>
          {projects.length ? <div className="list">{projects.map((project) => (
            <div className="list-row" key={project.id}>
              <div className="admin-project-body">
                <strong>{project.name}</strong>
                <p className="small muted">{project.reference}{project.request ? ` · ${projectWords[locale].fromRequest} ${project.request.reference}` : ""} · {statusText("project", project.status, locale)}{project.quotations?.[0] ? ` · ${project.quotations[0].number}: ${statusText("quote", project.quotations[0].status, locale)}` : ""}</p>
                {project.customer && <p className="small">{project.customer.name}{project.customer.phone ? <> · <a href={`tel:${project.customer.phone.replace(/[^\d+]/g, "")}`}>{project.customer.phone}</a></> : null} · {project.customer.email}</p>}
                <p>{project.city ?? t("cityNotProvided")}</p>
                {project.notes && <p className="small admin-project-notes">{project.notes}</p>}
                <p>{project.items.map((item) => `${item.product?.name ?? item.service?.name ?? t("unknownItem")} × ${item.quantity}`).join(", ") || t("itemsNotProvided")}</p>
                <ProjectStatusActions projectId={project.id} status={project.status} />
                <details className="admin-records-accordion"><summary>{t("issueQuote")}</summary><AdminQuoteForm projectId={project.id} /></details>
              </div>
            </div>
          ))}</div> : <AdminEmpty icon="network" text={t("noProjects")} action={availableSections.includes("requests") ? { href: "/admin?section=requests", label: pw.openProject } : undefined} />}
        </section>}

        {availableSections.includes("invoices") && <section className={`panel-card admin-panel-section ${selectedSection === "invoices" ? "active" : ""}`}>
          {quotations.length ? <details className="admin-records-accordion"><summary>{t("createInvoice")} · {quotations.length}</summary><div className="list">{quotations.map((quote) => (
            <div className="list-row" key={quote.id}>
              <div><strong>{quote.number} · {quote.project.name}</strong><p>{quote.currency} · {quote.invoices.length ? quote.invoices.map((invoice) => `${invoice.number} (${invoice.status})`).join(", ") : t("noInvoiceIssued")}</p></div>
              {!quote.invoices.length && <AdminInvoiceCreate quotationId={quote.id} />}
            </div>
          ))}</div></details> : <AdminEmpty icon="receipt" text={pw.noQuotes} action={availableSections.includes("projects") ? { href: "/admin?section=projects", label: pw.toQuotes } : undefined} />}
        </section>}

        {availableSections.includes("subscriptions") && <section className={`panel-card admin-panel-section ${selectedSection === "subscriptions" ? "active" : ""}`}>
          <details className="admin-editor-accordion" ref={planEditorRef}>
            <summary>{editingPlan ? `${t("edit")} · ${editingPlan.name}` : t("addPlan")}</summary>
            <form className="form" key={editingPlan?.id ?? "new-plan"} onSubmit={savePlan}>
            <div className="form-row"><div className="field"><label>{t("planName")}</label><input name="name" defaultValue={editingPlan?.name ?? ""} minLength={2} maxLength={100} required /></div><div className="field"><label>{t("billingInterval")}</label><select name="interval" defaultValue={editingPlan?.interval ?? "MONTHLY"}><option value="MONTHLY">{t("monthly")}</option><option value="ANNUAL">{t("annual")}</option><option value="CUSTOM">{t("custom")}</option></select></div></div>
            <div className="form-row"><div className="field"><label>{t("optionalPriceMinor")}</label><input name="price" inputMode="decimal" autoComplete="off" defaultValue={minorToMajorInput(editingPlan?.priceMinor)} placeholder="1250000" /></div><div className="field"><label>{t("currency")}</label><input name="currency" defaultValue={editingPlan?.currency ?? "UZS"} minLength={3} maxLength={3} required /></div></div>
            <div className="form-row"><div className="field"><label>{t("trialDaysRange")}</label><input name="trialDays" type="number" min="0" max="90" defaultValue={editingPlan?.trialDays ?? 30} required /></div><div className="field"><label>{t("planFeatures")}</label><input name="features" defaultValue={editingPlan?.features.join(", ") ?? ""} maxLength={1000} /></div></div>
            <p className="small muted">{t("planBillingWarning")}</p>
            <div className="hero-actions"><button className="button" disabled={busy}>{editingPlan ? t("save") : t("addPlan")}</button>{editingPlan && <button className="button ghost" type="button" onClick={() => { setEditingPlan(null); if (planEditorRef.current) planEditorRef.current.open = false; }}>{t("cancel")}</button>}</div>
            </form>
          </details>
          <details className="admin-records-accordion"><summary>{t("monitoringPlans")} · {plans.length}</summary>
            <div className="list">{plans.map((plan) => <div className="list-row" key={plan.id}><div><strong>{plan.name}</strong><p className="small muted">{plan.active ? t("active") : t("archived")} · {plan.interval} · {plan.trialDays} {t("trialDays")} · {plan.priceMinor === null ? t("negotiatedPrice") : `${formatNumber(plan.priceMinor / 100)} ${plan.currency}`}</p></div><div className="hero-actions"><button className="button secondary small" onClick={() => { setEditingPlan(plan); if (planEditorRef.current) planEditorRef.current.open = true; }}>{t("edit")}</button><button className={`button small ${plan.active ? "danger" : "secondary"}`} disabled={busy} onClick={() => togglePlan(plan)}>{plan.active ? t("archive") : t("enableAccount")}</button></div></div>)}</div>
          </details>
        </section>}

        {availableSections.includes("payments") && <section className={`panel-card admin-panel-section ${selectedSection === "payments" ? "active" : ""}`}>
          {pendingPayments.length ? <div className="list">{pendingPayments.map((payment) => (
            <div className="list-row" key={payment.id}>
              <div><strong>{payment.invoice.number} · {payment.reference}</strong><p>{formatNumber(payment.amountMinor / 100)} {payment.currency} · {payment.method}</p>{payment.proofMediaId && <a className="small text-link" href={`/api/media/${payment.proofMediaId}`} target="_blank" rel="noreferrer">{t("walletProof")}</a>}</div>
              <div className="hero-actions"><button className="button" onClick={() => reviewPayment(payment.id, "VERIFIED")}>{t("verifyPayment")}</button><button className="button danger" onClick={() => reviewPayment(payment.id, "REJECTED")}>{t("reject")}</button></div>
            </div>
          ))}</div> : <AdminEmpty icon="creditCard" text={t("noPendingPayments")} />}
          <p className="small muted">{t("paymentProviderWarning")}</p>
        </section>}
        {availableSections.includes("content") && <div className={`admin-panel-section ${selectedSection === "content" ? "active" : ""}`}><DesktopOnlyNote path="/admin?section=content" /><AdminHomeLayout /><AdminHomeFacts /><AdminPartnerBrands /><SiteBlockManager blocks={siteBlocks} /></div>}
        {availableSections.includes("portfolio") && <div className={`admin-panel-section ${selectedSection === "portfolio" ? "active" : ""}`}><PortfolioManager posts={portfolioPosts} /></div>}
        {availableSections.includes("wallet") && <div className={`admin-panel-section ${selectedSection === "wallet" ? "active" : ""}`}>
          {isPrivileged && <TecGiftManager users={users} actorId={actorId} />}
          <WalletReviewManager transactions={walletRequests} />
        </div>}
        {availableSections.includes("system") && <div className={`admin-panel-section ${selectedSection === "system" ? "active" : ""}`}>{isPrivileged && <AdminIntegrations />}<SystemStatus /></div>}
        {availableSections.includes("users") && <div className={`admin-panel-section ${selectedSection === "users" ? "active" : ""}`}><StaffManagement users={users} founder={role === "FOUNDER"} /></div>}
        </div>
    </div>
  );
}
