/**
 * The CRM's rules: what each role may see and do, who gets a new request, by when it must be answered and
 * which requests need attention. Pure, tested alone (crm-rules.test.ts); lib/crm-desk.ts applies them.
 */
import type { RequestStatus } from "@prisma/client";
import { z } from "zod";
import { PIPELINE, stageOf, type PipelineStage } from "./crm";

/* ---------- Roles ---------- */

export const CRM_ROLES = ["HEAD", "MANAGER", "OPERATOR", "TECHNICIAN"] as const;
export type CrmRole = (typeof CRM_ROLES)[number];
export const isCrmRole = (value: unknown): value is CrmRole => CRM_ROLES.includes(value as CrmRole);

/** ALL: every request. OWN: one's own, and those nobody has yet. JOBS: only those given to this person. */
export type CrmScope = "ALL" | "OWN" | "JOBS" | "NONE";

export type CrmPower = {
  role: CrmRole | null;
  scope: CrmScope;
  /** Hand any request to anyone. */
  assign: boolean;
  /** Take a request nobody has. */
  take: boolean;
  create: boolean;
  /** See and set expected sums. */
  money: boolean;
  /** The team page: load and results of each person. */
  team: boolean;
  /** Roles and distribution settings. */
  settings: boolean;
  /** Statuses this role may set (the status rules still decide whether the step exists). */
  statuses: readonly RequestStatus[];
};

const EVERY: readonly RequestStatus[] = ["UNDER_REVIEW", "CONTACTED", "INSPECTION_REQUIRED", "QUOTATION_SENT", "APPROVED", "IN_PROGRESS", "COMPLETED", "REJECTED", "CANCELLED"];
const NOTHING: CrmPower = { role: null, scope: "NONE", assign: false, take: false, create: false, money: false, team: false, settings: false, statuses: [] };

const byRole: Record<CrmRole, Omit<CrmPower, "role" | "settings">> = {
  HEAD: { scope: "ALL", assign: true, take: true, create: true, money: true, team: true, statuses: EVERY },
  MANAGER: { scope: "OWN", assign: false, take: true, create: true, money: true, team: false, statuses: EVERY },
  // Answers, checks the details and hands over; prices and agreements are the manager's.
  OPERATOR: { scope: "ALL", assign: true, take: true, create: true, money: false, team: false, statuses: ["UNDER_REVIEW", "CONTACTED", "INSPECTION_REQUIRED", "REJECTED", "CANCELLED"] },
  TECHNICIAN: { scope: "JOBS", assign: false, take: false, create: false, money: false, team: false, statuses: ["IN_PROGRESS", "COMPLETED"] }
};

/**
 * What this person may do in the CRM. Founders and admins do everything whatever their role. Staff need the
 * REQUESTS module; those not given a role yet keep what they had before roles existed.
 */
export function crmPower(actor: { role: string; permissions: readonly string[] }, memberRole: string | null | undefined): CrmPower {
  const role = isCrmRole(memberRole) ? memberRole : null;
  if (actor.role === "FOUNDER" || actor.role === "ADMIN") return { role, ...byRole.HEAD, settings: true };
  if (actor.role !== "STAFF" || !actor.permissions.includes("REQUESTS")) return NOTHING;
  if (!role) return { role: null, ...byRole.HEAD, team: false, settings: false };
  return { role, ...byRole[role], settings: false };
}

/** Whether a request is within this person's reach. */
export function canSeeRequest(power: CrmPower, me: string, request: { assigneeId: string | null; technicianId: string | null }): boolean {
  if (power.scope === "ALL") return true;
  if (power.scope === "NONE") return false;
  if (request.assigneeId === me || request.technicianId === me) return true;
  return power.scope === "OWN" && request.assigneeId === null;
}

/** Whether `me` may change who is responsible from `from` to `to`. */
export function canHandOver(power: CrmPower, me: string, from: string | null, to: string | null): boolean {
  if (power.assign) return true;
  if (!power.take) return false;
  return (from === null && to === me) || (from === me && to === null);
}

/* ---------- Fixed lists ---------- */

export const LOST_REASONS = ["PRICE", "COMPETITOR", "NO_ANSWER", "POSTPONED", "NOT_NEEDED", "AREA", "DUPLICATE", "OTHER"] as const;
export type LostReason = (typeof LOST_REASONS)[number];
export const CRM_SOURCES = ["SITE", "PHONE", "TELEGRAM", "INSTAGRAM", "REFERRAL", "REPEAT", "OFFICE", "OTHER"] as const;
export type CrmSource = (typeof CRM_SOURCES)[number];
export const TASK_KINDS = ["CALL", "VISIT", "QUOTE", "MESSAGE", "OTHER"] as const;
export type TaskKind = (typeof TASK_KINDS)[number];
/** The largest sum the column holds (whole so'm). */
export const AMOUNT_MAX = 2_000_000_000;

/** A lost request needs its reason; any other move carries none. */
export function lossCheck(to: RequestStatus, reason: string | null | undefined): { ok: true; reason: LostReason | null } | { ok: false } {
  if (to !== "REJECTED" && to !== "CANCELLED") return { ok: true, reason: null };
  return LOST_REASONS.includes(reason as LostReason) ? { ok: true, reason: reason as LostReason } : { ok: false };
}

/* ---------- Settings ---------- */

export const CRM_SETTINGS_KEY = "crmSettings";
const clock = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
const percent = z.number().int().min(0).max(100);

export const crmSettingsSchema = z.object({
  /** Hand new requests out automatically. */
  auto: z.boolean(),
  /** TURN: in turn. LOAD: to whoever has the least open work. */
  method: z.enum(["TURN", "LOAD"]),
  /** A customer who came before goes back to the same person. */
  sticky: z.boolean(),
  /** Working minutes to the first reply; 0 turns deadlines off. */
  replyMinutes: z.number().int().min(0).max(2880),
  /** How many times an unanswered request passes to the next person before the head is told. */
  passes: z.number().int().min(0).max(5),
  workStart: clock,
  workEnd: clock,
  /** Working days, 1 (Monday) to 7 (Sunday). */
  workDays: z.array(z.number().int().min(1).max(7)).min(1).max(7),
  /** Days in one stage after which a request counts as stuck. */
  stuckDays: z.number().int().min(1).max(90),
  /** The chance of winning at each stage, for the expected income. */
  chances: z.object({ new: percent, review: percent, quoted: percent, accepted: percent, working: percent })
}).refine(value => value.workStart < value.workEnd, { path: ["workEnd"] });
export type CrmSettings = z.infer<typeof crmSettingsSchema>;

export const defaultCrmSettings: CrmSettings = {
  auto: true, method: "TURN", sticky: true, replyMinutes: 30, passes: 1,
  workStart: "09:00", workEnd: "18:00", workDays: [1, 2, 3, 4, 5, 6], stuckDays: 7,
  chances: { new: 10, review: 25, quoted: 50, accepted: 80, working: 95 }
};

export function parseCrmSettings(raw: string | null | undefined): CrmSettings {
  if (!raw) return defaultCrmSettings;
  try {
    const parsed = crmSettingsSchema.safeParse({ ...defaultCrmSettings, ...JSON.parse(raw) });
    return parsed.success ? parsed.data : defaultCrmSettings;
  } catch {
    return defaultCrmSettings;
  }
}

/* ---------- Working time (Tashkent, UTC+5, no daylight saving) ---------- */

const OFFSET = 5 * 60 * 60 * 1000;
const DAY = 24 * 60 * 60 * 1000;
const MINUTE = 60 * 1000;
const minutesOf = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3));

/** Midnight in Tashkent of the day `at` falls on, as a UTC instant. */
export function dayStart(at: Date): Date {
  return new Date(Math.floor((at.getTime() + OFFSET) / DAY) * DAY - OFFSET);
}

/** `minutes` of working time after `from`: nights and days off do not count. */
export function addWorkingMinutes(from: Date, minutes: number, settings: Pick<CrmSettings, "workStart" | "workEnd" | "workDays">): Date {
  const open = minutesOf(settings.workStart) * MINUTE, close = minutesOf(settings.workEnd) * MINUTE;
  let left = minutes * MINUTE;
  let midnight = dayStart(from).getTime();
  let cursor = from.getTime();
  // 400 days is far past any deadline the settings allow; it only bounds the loop.
  for (let day = 0; day < 400; day += 1) {
    // 1 January 1970 was a Thursday (4).
    const weekday = ((Math.floor((midnight + OFFSET) / DAY) + 3) % 7) + 1;
    if (settings.workDays.includes(weekday)) {
      const start = Math.max(cursor, midnight + open), end = midnight + close;
      if (start < end) {
        if (start + left <= end) return new Date(start + left);
        left -= end - start;
      }
    }
    midnight += DAY;
    cursor = midnight;
  }
  return new Date(from.getTime() + minutes * MINUTE);
}

/* ---------- Distribution ---------- */

export type Candidate = {
  id: string;
  receives: boolean;
  available: boolean;
  awayUntil: Date | null;
  capacity: number;
  open: number;
  serviceIds: readonly string[];
  regions: readonly string[];
  lastAssignedAt: Date | null;
};
export type Lead = { serviceId: string | null; place: string | null; previousAssigneeId: string | null };
export type PickReason = "RETURNING" | "SKILL" | "TURN" | "LOAD";

/** At work now: marked available, or the away time has passed. */
export function isPresent(person: Pick<Candidate, "available" | "awayUntil">, now: Date): boolean {
  if (person.awayUntil) return person.awayUntil.getTime() <= now.getTime();
  return person.available;
}

const plain = (text: string) => text.toLocaleLowerCase().replace(/[‘’ʻʼ'`]/g, "");

/** Narrows to those who name `match` in their list; else those who take everything; else nobody is ruled out. */
function narrow(people: Candidate[], list: (person: Candidate) => readonly string[], match: ((item: string) => boolean) | null): { people: Candidate[]; special: boolean } {
  if (match) {
    const special = people.filter(person => list(person).some(match));
    if (special.length) return { people: special, special: true };
  }
  const general = people.filter(person => list(person).length === 0);
  return { people: general.length ? general : people, special: false };
}

/**
 * Who gets a new request. In order: the person this customer worked with before, then those who take this
 * service and this city, then the turn (longest without a new one) or the lightest load. Someone away,
 * not receiving, full, or in `skip` is never picked. Null: nobody can take it now.
 */
export function pickAssignee(candidates: readonly Candidate[], lead: Lead, settings: Pick<CrmSettings, "method" | "sticky">, now: Date, skip: readonly string[] = []): { id: string; reason: PickReason } | null {
  const present = candidates.filter(person => person.receives && isPresent(person, now) && !skip.includes(person.id));
  // A returning customer goes to their own person even when that person's list is full.
  if (settings.sticky && lead.previousAssigneeId && present.some(person => person.id === lead.previousAssigneeId)) return { id: lead.previousAssigneeId, reason: "RETURNING" };
  const free = present.filter(person => person.capacity === 0 || person.open < person.capacity);
  if (!free.length) return null;
  const service = lead.serviceId, place = lead.place ? plain(lead.place) : "";
  const bySkill = narrow(free, person => person.serviceIds, service ? item => item === service : null);
  const byPlace = narrow(bySkill.people, person => person.regions, place ? item => item.trim() !== "" && place.includes(plain(item.trim())) : null);
  const waited = (person: Candidate) => person.lastAssignedAt?.getTime() ?? 0;
  const load = (person: Candidate) => person.capacity > 0 ? person.open / person.capacity : person.open / 20;
  const [first] = [...byPlace.people].sort((a, b) => (settings.method === "LOAD" ? load(a) - load(b) : 0) || waited(a) - waited(b) || a.id.localeCompare(b.id));
  return { id: first.id, reason: bySkill.special || byPlace.special ? "SKILL" : settings.method };
}

/** An unanswered request past its deadline: pass it on, or tell the head. */
export function overdueStep(request: { reassignCount: number }, settings: Pick<CrmSettings, "auto" | "passes">, hasNext: boolean): "PASS" | "TELL_HEAD" {
  return settings.auto && hasNext && request.reassignCount < settings.passes ? "PASS" : "TELL_HEAD";
}

/* ---------- Attention ---------- */

export type Attention = "LATE" | "TASK_LATE" | "NO_TASK" | "STUCK";
export const CLOSED: readonly RequestStatus[] = ["COMPLETED", "REJECTED", "CANCELLED"];

/** Why a request needs a look, most urgent first. A new request waits for its first reply; later ones need a next step. */
export function attentionOf(request: { status: RequestStatus; responseDueAt: Date | null; firstResponseAt: Date | null; stageChangedAt: Date | null; createdAt: Date; nextTaskAt: Date | null }, now: Date, stuckDays: number): Attention[] {
  if (CLOSED.includes(request.status)) return [];
  const found: Attention[] = [];
  if (request.status === "NEW" && !request.firstResponseAt && request.responseDueAt && request.responseDueAt <= now) found.push("LATE");
  if (request.nextTaskAt && request.nextTaskAt <= now) found.push("TASK_LATE");
  if (!request.nextTaskAt && request.status !== "NEW") found.push("NO_TASK");
  if (now.getTime() - (request.stageChangedAt ?? request.createdAt).getTime() > stuckDays * DAY) found.push("STUCK");
  return found;
}

/* ---------- Project steps seen on the request ---------- */

/**
 * A quote sent, accepted or a project started moves its request along, but never back and never out of a
 * closed state (the staff member may have moved it further already).
 */
export function followsProject(from: RequestStatus, to: RequestStatus): boolean {
  const here = stageOf(from), there = stageOf(to);
  return !CLOSED.includes(from) && here !== null && there !== null && PIPELINE.indexOf(there) > PIPELINE.indexOf(here);
}

/* ---------- Results ---------- */

/** Won out of those decided, in percent; null when nothing is decided yet. */
export function winRate(won: number, lost: number): number | null {
  return won + lost > 0 ? Math.round((won / (won + lost)) * 100) : null;
}

/** Expected income: each open stage's sum by its chance. */
export function forecast(sums: Partial<Record<PipelineStage, number>>, chances: CrmSettings["chances"]): number {
  return Math.round((Object.keys(chances) as (keyof CrmSettings["chances"])[]).reduce((total, stage) => total + (sums[stage] ?? 0) * chances[stage] / 100, 0));
}

/** How many requests reached each stage, from how many got no further than it. */
export function funnel(furthest: Partial<Record<number, number>>): { stage: PipelineStage; count: number }[] {
  return PIPELINE.map((stage, index) => ({ stage, count: PIPELINE.reduce((sum, _, at) => at >= index ? sum + (furthest[at] ?? 0) : sum, 0) }));
}
