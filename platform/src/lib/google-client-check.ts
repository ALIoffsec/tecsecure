export type GoogleClientCheck = "ok" | "badSecret" | "badClient" | "unknown";

/** What Google's token endpoint says about a client when it is asked with a code that cannot be valid. */
export function readGoogleClientAnswer(body: unknown): GoogleClientCheck {
  const { error, error_description: description } = (body && typeof body === "object" ? body : {}) as { error?: unknown; error_description?: unknown };
  // The client was accepted and only the made-up code refused.
  if (error === "invalid_grant") return "ok";
  if (error !== "invalid_client") return "unknown";
  return typeof description === "string" && /secret/i.test(description) ? "badSecret" : "badClient";
}

/** Asks Google whether a client ID and secret belong together. "unknown" when Google cannot be reached. */
export async function checkGoogleClient(clientId: string, clientSecret: string): Promise<GoogleClientCheck> {
  try {
    const response = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      body: new URLSearchParams({
        grant_type: "authorization_code", code: "tecsecure-check", client_id: clientId, client_secret: clientSecret,
        redirect_uri: `${process.env.NEXTAUTH_URL ?? "https://tecsecure.uz"}/api/auth/callback/google`
      }),
      cache: "no-store", signal: AbortSignal.timeout(8000)
    });
    return readGoogleClientAnswer(await response.json());
  } catch {
    return "unknown";
  }
}
