import type { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getAiCredentials } from "@/lib/integration-credentials";
import { jsonFrom, parseAiSettings, type AiSettings } from "@/lib/ai-rules";
import { AI_BACKUP_MODELS, AiError, askGemini, type AiAnswer } from "@/lib/ai-provider";

export const AI_SETTINGS_KEY = "ai:settings";
export type AiAgent = "CHAT" | "CONTENT" | "TEST";

export async function loadAiSettings(): Promise<AiSettings> {
  return parseAiSettings((await prisma.siteSetting.findUnique({ where: { key: AI_SETTINGS_KEY }, select: { value: true } }))?.value);
}

/** Midnight in Tashkent (UTC+5 all year), where the daily limits start again. */
export function startOfDay(now = new Date()): Date {
  const shift = 5 * 60 * 60 * 1000;
  return new Date(Math.floor((now.getTime() + shift) / 86_400_000) * 86_400_000 - shift);
}

export const runsToday = (agent: AiAgent) => prisma.aiRun.count({ where: { agent, createdAt: { gte: startOfDay() } } });

const MINUTE = 60_000;
/** Models that just refused or kept us waiting, and until when they are left alone. Lost on restart, which is fine. */
const resting = new Map<string, number>();
function rest(model: string, error: AiError): void {
  const wait = error.kind === "model" || /PerDay/i.test(error.detail) ? 60 * MINUTE : error.kind === "limit" ? 2 * MINUTE : MINUTE;
  resting.set(model, Date.now() + wait);
}

/**
 * One question to the model, answered in the given shape. Counts against the agent's daily limit and is logged
 * without its text. Throws AiError; callers decide what silence means for them.
 */
export async function askAi<T>(agent: AiAgent, settings: AiSettings, input: { system: string; user: string; schema: Record<string, unknown>; check: z.ZodType<T>; backup?: boolean; timeoutMs?: number }): Promise<T> {
  const { apiKey } = await getAiCredentials();
  if (!apiKey) throw new AiError("no-key");
  const limit = agent === "CHAT" ? settings.chatPerDay : agent === "CONTENT" ? settings.contentPerDay : 200;
  if (await runsToday(agent) >= limit) throw new AiError("daily-limit");

  const ask = async (model: string): Promise<T> => {
    const started = Date.now();
    let answer: AiAnswer | null = null;
    try {
      answer = await askGemini({ apiKey, model, system: input.system, user: input.user, schema: input.schema, timeoutMs: input.timeoutMs });
      const parsed = input.check.safeParse(jsonFrom(answer.text));
      if (!parsed.success) throw new AiError("failed", "unexpected answer shape");
      await log("OK", answer);
      return parsed.data;
    } catch (error) {
      const failure = error instanceof AiError ? error : new AiError("failed", error instanceof Error ? error.name : "unknown");
      await log("ERROR", answer, failure.message.slice(0, 400));
      throw failure;
    }
    async function log(status: "OK" | "ERROR", result: AiAnswer | null, error?: string) {
      await prisma.aiRun.create({ data: { agent, status, model, inputTokens: result?.inputTokens ?? 0, outputTokens: result?.outputTokens ?? 0, durationMs: Date.now() - started, error } });
    }
  };

  const chosen = agent === "CONTENT" ? settings.model : settings.chatModel;
  // The test button must report the chosen model itself, never a backup's success.
  if (!(input.backup ?? agent !== "TEST")) return ask(chosen);
  const all = [...new Set([chosen, ...AI_BACKUP_MODELS])];
  const awake = all.filter(model => (resting.get(model) ?? 0) <= Date.now());
  let first: unknown;
  for (const model of (awake.length ? awake : all).slice(0, 3)) {
    try { return await ask(model); } catch (error) {
      first ??= error;
      if (!(error instanceof AiError) || error.kind === "key") throw error;
      if (error.kind !== "failed") rest(model, error);
    }
  }
  throw first;
}

/** Old log lines and prepared chat replies are not kept: the conversation itself is the record. */
export async function cleanAiRecords(now = Date.now()): Promise<void> {
  const day = 86_400_000;
  await prisma.aiRun.deleteMany({ where: { createdAt: { lt: new Date(now - 90 * day) } } });
  await prisma.aiDraft.deleteMany({ where: { agent: "CHAT", createdAt: { lt: new Date(now - 30 * day) } } });
}
