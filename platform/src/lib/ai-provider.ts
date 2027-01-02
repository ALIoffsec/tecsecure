/**
 * The one place that talks to the language model: Google Gemini through its chat-completions address, which has
 * a free tier. Another provider means another function with this shape; nothing else in the app knows who answers.
 */
const BASE = "https://generativelanguage.googleapis.com/v1beta/openai";
/** Asked in this order when the chosen model is out of its free quota, slow or gone; all have a free tier. */
export const AI_BACKUP_MODELS = ["gemini-3.5-flash-lite", "gemini-helium", "gemini-3.8-flash", "gemini-3.1-flash-lite"];

/** key: refused key; model: unknown model; limit: out of quota; busy: overloaded or too slow; failed: anything else. */
export type AiErrorKind = "no-key" | "key" | "model" | "limit" | "daily-limit" | "busy" | "failed";
export class AiError extends Error {
  constructor(readonly kind: AiErrorKind, readonly detail = "") { super(`AI ${kind}${detail ? `: ${detail}` : ""}`); }
}

export type AiAnswer = { text: string; model: string; inputTokens: number; outputTokens: number };
type AskInput = { apiKey: string; model: string; system: string; user: string; schema: Record<string, unknown>; timeoutMs?: number };

/** The provider's message in one line, with the quota it names first: that is what tells an admin what ran out. */
async function errorText(response: Response): Promise<string> {
  const raw = (await response.text().catch(() => "")).replace(/\s+/g, " ");
  const field = (name: string) => new RegExp(`"${name}": ?"?([^",}]+)`).exec(raw)?.[1]?.trim();
  const quota = [field("quotaId"), field("quotaValue") && `limit ${field("quotaValue")}`, field("retryDelay") && `retry ${field("retryDelay")}`].filter(Boolean).join(", ");
  return `${quota ? `[${quota}] ` : ""}${/"message": ?"((?:[^"\\]|\\.)*)"/.exec(raw)?.[1] ?? raw}`.slice(0, 300);
}

function kindOf(status: number, detail: string): AiErrorKind {
  if (status === 401 || status === 403 || /api key not valid|API_KEY_INVALID/i.test(detail)) return "key";
  if (status === 404) return "model";
  if (status === 429) return "limit";
  if (status === 408 || status >= 500) return "busy";
  return "failed";
}

async function post(apiKey: string, body: unknown, timeoutMs: number): Promise<Response> {
  try {
    return await fetch(`${BASE}/chat/completions`, {
      method: "POST", cache: "no-store", signal: AbortSignal.timeout(timeoutMs),
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` }, body: JSON.stringify(body)
    });
  } catch (error) {
    const name = error instanceof Error ? error.name : "network";
    throw new AiError(name === "TimeoutError" ? "busy" : "failed", name);
  }
}

/** Overload at the provider often passes within seconds, so such an answer is asked for once more. */
async function postTwice(apiKey: string, body: unknown, timeoutMs: number): Promise<Response> {
  const response = await post(apiKey, body, timeoutMs);
  if (response.status < 500) return response;
  await response.body?.cancel().catch(() => undefined);
  await new Promise(resolve => setTimeout(resolve, 2000));
  return post(apiKey, body, timeoutMs);
}

export async function askGemini({ apiKey, model, system, user, schema, timeoutMs = 45_000 }: AskInput): Promise<AiAnswer> {
  const plain = { model, messages: [{ role: "system", content: system }, { role: "user", content: user }] };
  const shaped = { ...plain, reasoning_effort: "low", response_format: { type: "json_schema", json_schema: { name: "answer", schema } } };
  let response = await postTwice(apiKey, shaped, timeoutMs);
  if (response.status === 400) {
    const detail = await errorText(response);
    if (kindOf(400, detail) === "key") throw new AiError("key", detail);
    // A model that does not take the extra settings still answers in JSON when the prompt asks for it.
    response = await postTwice(apiKey, plain, timeoutMs);
  }
  if (!response.ok) {
    const detail = `${response.status} ${await errorText(response)}`;
    throw new AiError(kindOf(response.status, detail), detail);
  }
  const data = await response.json().catch(() => null) as { choices?: { message?: { content?: unknown } }[]; usage?: { prompt_tokens?: number; completion_tokens?: number } } | null;
  const text = data?.choices?.[0]?.message?.content;
  if (typeof text !== "string" || !text.trim()) throw new AiError("failed", "empty answer");
  return { text, model, inputTokens: data?.usage?.prompt_tokens ?? 0, outputTokens: data?.usage?.completion_tokens ?? 0 };
}

/** Text models this key may use, newest names first. */
export async function listGeminiModels(apiKey: string): Promise<string[]> {
  const response = await fetch(`${BASE}/models`, { cache: "no-store", signal: AbortSignal.timeout(15_000), headers: { Authorization: `Bearer ${apiKey}` } }).catch(() => null);
  if (!response) throw new AiError("failed", "network");
  if (!response.ok) { const detail = `${response.status} ${await errorText(response)}`; throw new AiError(kindOf(response.status, detail), detail); }
  const data = await response.json().catch(() => null) as { data?: { id?: unknown }[] } | null;
  return (data?.data ?? []).map(item => typeof item.id === "string" ? item.id.replace(/^models\//, "") : "")
    .filter(id => /^gem(ini|ma)-/.test(id) && !/(image|tts|audio|live|embedding|vision|transcribe|robotics|computer)/.test(id)).sort().reverse();
}
