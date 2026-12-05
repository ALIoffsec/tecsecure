/**
 * The ways one account can sign in, for Settings → "Ways to sign in" (connect / disconnect) and for the rule
 * that the last remaining way cannot be disconnected. Pure, tested alone (sign-in-methods.test.ts).
 */
export type SignInMethod = "password" | "phone" | "telegram" | `oauth:${string}`;

export type SignInFacts = {
  passwordSet: boolean;
  realEmail: boolean;
  phoneVerified: boolean;
  /** SMS or Telegram codes can be sent, so a proved number really signs in. */
  phoneCodes: boolean;
  telegram: boolean;
  /** Linked providers that are configured right now. */
  oauth: string[];
};

export function signInMethods(facts: SignInFacts): SignInMethod[] {
  const methods: SignInMethod[] = [];
  if (facts.passwordSet && facts.realEmail) methods.push("password");
  if (facts.phoneVerified && facts.phoneCodes) methods.push("phone");
  if (facts.telegram) methods.push("telegram");
  for (const provider of facts.oauth) methods.push(`oauth:${provider}`);
  return methods;
}

/** A way may be disconnected only while another one stays. */
export function canDisconnect(methods: SignInMethod[], removing: SignInMethod): boolean {
  return methods.includes(removing) && methods.some(method => method !== removing);
}
