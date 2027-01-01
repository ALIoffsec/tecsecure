/**
 * The CRM's pipeline: the request statuses grouped into the stages staff work through, and which drag
 * from one stage to another is a real status change. Moving a card goes through the same request route
 * and rules as before (lib/request-status.ts), so the board can never skip a step. Pure, tested alone.
 */
import type { RequestStatus } from "@prisma/client";
import { canTransitionRequest } from "./request-status";

export const PIPELINE = ["new", "review", "quoted", "accepted", "working", "done"] as const;
export type PipelineStage = (typeof PIPELINE)[number];

const stageStatuses: Record<PipelineStage, RequestStatus[]> = {
  new: ["NEW"],
  review: ["UNDER_REVIEW", "CONTACTED", "INSPECTION_REQUIRED"],
  quoted: ["QUOTATION_SENT"],
  accepted: ["APPROVED"],
  working: ["IN_PROGRESS"],
  done: ["COMPLETED"]
};

/** The stage a request is shown in; null for rejected or cancelled ones (they leave the board). */
export function stageOf(status: RequestStatus): PipelineStage | null {
  return PIPELINE.find(stage => stageStatuses[stage].includes(status)) ?? null;
}

export function statusesOf(stage: PipelineStage): RequestStatus[] {
  return stageStatuses[stage];
}

/**
 * The status a card dropped on a stage moves to, or null when staff may not make that move. Within the
 * review stage the first allowed status counts; dropping on its own stage changes nothing.
 */
export function moveTarget(from: RequestStatus, stage: PipelineStage): RequestStatus | null {
  if (stageOf(from) === stage) return null;
  return stageStatuses[stage].find(to => canTransitionRequest(from, to, false)) ?? null;
}

/** The staff's own fields on a request: left out of everything a customer receives. */
export const INTERNAL_REQUEST_FIELDS = {
  assigneeId: true, technicianId: true, amountSom: true, priority: true, source: true, lostReason: true, assignedAt: true, responseDueAt: true,
  firstResponseAt: true, stageChangedAt: true, reassignCount: true, escalatedAt: true, visitAt: true
} as const;

/** One line of a customer's history, newest first. */
export type TimelineEntry = { at: string; kind: "request" | "status" | "quote" | "invoice" | "payment" | "order" | "message"; title: string; detail?: string; href?: string };

export function sortTimeline(entries: TimelineEntry[]): TimelineEntry[] {
  return [...entries].sort((a, b) => b.at.localeCompare(a.at));
}

/** The CRM modules that open a customer's card (their name, email and phone). */
export const CRM_MODULES = ["REQUESTS", "PROJECTS", "PAYMENTS", "PRODUCTS", "WALLET"] as const;
type Actor = { role: string; permissions: readonly string[] };

/**
 * What a staff member may see about customers. Founders and admins see everything; other staff only the
 * parts their modules cover. Without any CRM module the customer card and the customer search stay
 * closed. Conversations follow the inbox's own rule (every staff member works it).
 */
export function crmAccess(actor: Actor) {
  const all = actor.role === "FOUNDER" || actor.role === "ADMIN";
  const staff = all || actor.role === "STAFF";
  const has = (module: (typeof CRM_MODULES)[number]) => all || (staff && actor.permissions.includes(module));
  const modules = Object.fromEntries(CRM_MODULES.map(module => [module, has(module)])) as Record<(typeof CRM_MODULES)[number], boolean>;
  return { ...modules, customers: CRM_MODULES.some(has), conversations: staff };
}

/** A reference number short enough for a card: its last six characters (the full one goes in a tooltip). */
export function shortReference(reference: string): string {
  return reference.length > 8 ? `…${reference.slice(-6)}` : reference;
}
