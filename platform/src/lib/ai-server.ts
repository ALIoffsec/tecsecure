import type { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getAiCredentials } from "@/lib/integration-credentials";
import { jsonFrom, parseAiSettings, type AiSettings } from "@/lib/ai-rules";
import { AI_BACKUP_MODEL, AiError, askGemini, type AiAnswer } from "@/lib/ai-provider";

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
      answer = await askGemini({ apiKey, model, system: input.system, user: input.user, schema: input.schema, timeoutMs: model === settings.model ? input.timeoutMs : undefined });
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

  try {
    return await ask(settings.model);
  } catch (error) {
    // The test button must report the chosen model itself, never the backup's success.
    const retry = error instanceof AiError && ["limit", "busy", "failed"].includes(error.kind) && (input.backup ?? agent !== "TEST") && settings.model !== AI_BACKUP_MODEL;
    if (!retry) throw error;
    try { return await ask(AI_BACKUP_MODEL); } catch { throw error; }
  }
}

/** Old log lines and prepared chat replies are not kept: the conversation itself is the record. */
export async function cleanAiRecords(now = Date.now()): Promise<void> {
  const day = 86_400_000;
  await prisma.aiRun.deleteMany({ where: { createdAt: { lt: new Date(now - 90 * day) } } });
  await prisma.aiDraft.deleteMany({ where: { agent: "CHAT", createdAt: { lt: new Date(now - 30 * day) } } });
}
