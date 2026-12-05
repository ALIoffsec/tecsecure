import { beginSignIn } from "@/lib/two-factor";
import { randomBytes } from "node:crypto";
import { hash } from "bcryptjs";
import AzureAD from "next-auth/providers/azure-ad";
import GitHub from "next-auth/providers/github";
import Google from "next-auth/providers/google";
import Yandex from "next-auth/providers/yandex";
import type { NextAuthOptions } from "next-auth";
import { createSession } from "@/lib/auth";
import { getOAuthCredentials } from "@/lib/integration-credentials";
import { prisma } from "@/lib/prisma";
import { isReservedEmail } from "@/lib/validation";
import { holderState, releaseDeletedIdentity } from "@/lib/sign-in-identity";
import { getCurrentUser } from "@/lib/auth";
import { oauthSignIn } from "@/lib/staff-area";
import { OAUTH_LINK_COOKIE, oauthLinkOutcome, readLinkIntent } from "@/lib/oauth-link";
import { createMergeOffer } from "@/lib/account-merge";
import { cookies } from "next/headers";
import { safeNext, safeNextPath, TWO_FACTOR_NEXT_COOKIE, TWO_FACTOR_NEXT_SECONDS } from "@/lib/safe-next";

/** NextAuth keeps the page to return to in its own cookie; when the sign-in stops for the code, it is carried over. */
async function rememberNextForTwoFactor(): Promise<void> {
  const store = await cookies();
  const raw = store.get("__Secure-next-auth.callback-url")?.value ?? store.get("next-auth.callback-url")?.value;
  if (!raw) return;
  let next: string | null = null;
  try {
    const url = new URL(raw, "https://next.invalid");
    next = safeNextPath(url.pathname + url.search);
  } catch {
    next = null;
  }
  if (!next) return;
  store.set(TWO_FACTOR_NEXT_COOKIE, next, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: TWO_FACTOR_NEXT_SECONDS });
}

function normalizedEmail(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const email = value.trim().toLowerCase();
  return email.length > 0 && email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && !isReservedEmail(email)
    ? email
    : null;
}

/**
 * With a valid link intent for this provider from the signed-in account, the provider login is attached to that
 * account (or, when it belongs to another live account of the person, a merge is offered). Returns where to go,
 * or null when this is an ordinary sign-in.
 */
async function linkToSignedInAccount(provider: string, providerAccountId: string): Promise<string | null> {
  const store = await cookies();
  const intent = readLinkIntent(store.get(OAUTH_LINK_COOKIE)?.value, process.env.NEXTAUTH_SECRET ?? "");
  if (!intent || intent.provider !== provider) return null;
  store.delete(OAUTH_LINK_COOKIE);
  const current = await getCurrentUser();
  if (!current || current.id !== intent.userId) return null;
  const identity = await prisma.oAuthAccount.findUnique({
    where: { provider_providerAccountId: { provider, providerAccountId } },
    select: { user: { select: { id: true, role: true, active: true, deletedAt: true } } }
  });
  const outcome = oauthLinkOutcome(current.id, identity?.user ?? null, current.role);
  // Staff manage their logins in the admin panel, customers in the cabinet.
  const back = current.role === "CUSTOMER" ? "/portal/settings/security" : "/admin/account";
  if (outcome === "already") return `${back}?linked=1`;
  if (outcome === "taken") return `${back}?link=taken`;
  if (outcome === "merge" && identity) {
    await createMergeOffer(current.id, identity.user.id, "oauth");
    return `${back}?merge=1`;
  }
  if (identity?.user.deletedAt) await releaseDeletedIdentity(prisma, identity.user.id);
  await prisma.$transaction([
    prisma.oAuthAccount.create({ data: { userId: current.id, provider, providerAccountId } }),
    prisma.auditLog.create({ data: { actorId: current.id, action: "OAUTH_LINKED", entity: "User", entityId: current.id, metadata: { provider } } })
  ]);
  return `${back}?linked=1`;
}

export async function getAuthOptions(): Promise<NextAuthOptions> {
  const [googleCredentials, githubCredentials, yandexCredentials, microsoftCredentials] = await Promise.all([
    getOAuthCredentials("google"),
    getOAuthCredentials("github"),
    getOAuthCredentials("yandex"),
    getOAuthCredentials("microsoft")
  ]);
  const hasAuthSecret = Boolean(process.env.NEXTAUTH_SECRET);
  const providers: NextAuthOptions["providers"] = [
    ...(hasAuthSecret && googleCredentials.clientId && googleCredentials.clientSecret
      ? [Google({ clientId: googleCredentials.clientId, clientSecret: googleCredentials.clientSecret })]
      : []),
    ...(hasAuthSecret && githubCredentials.clientId && githubCredentials.clientSecret
      ? [GitHub({ clientId: githubCredentials.clientId, clientSecret: githubCredentials.clientSecret })]
      : []),
    ...(hasAuthSecret && yandexCredentials.clientId && yandexCredentials.clientSecret
      ? [Yandex({ clientId: yandexCredentials.clientId, clientSecret: yandexCredentials.clientSecret })]
      : []),
    ...(hasAuthSecret && microsoftCredentials.clientId && microsoftCredentials.clientSecret
      ? [AzureAD({
          clientId: microsoftCredentials.clientId,
          clientSecret: microsoftCredentials.clientSecret,
          id: "microsoft",
          name: "Microsoft",
          tenantId: microsoftCredentials.tenantId ?? "common"
        })]
      : [])
  ];

  return {
    providers,
    secret: process.env.NEXTAUTH_SECRET,
    session: { strategy: "jwt", maxAge: 14 * 24 * 60 * 60 },
    pages: { signIn: "/login" },
    callbacks: {
      // Only a customer page on this site; anything else ends in the cabinet.
      async redirect({ url, baseUrl }) {
        const origin = new URL(baseUrl).origin;
        let candidate: string | null = null;
        if (url.startsWith("/")) candidate = url;
        else {
          try {
            const parsed = new URL(url);
            if (parsed.origin === origin) candidate = parsed.pathname + parsed.search;
          } catch {
            candidate = null;
          }
        }
        return `${origin}${safeNext(candidate, "/portal")}`;
      },
      async signIn({ account, profile, user }) {
        if (!account || account.type !== "oauth") return false;
        if (!["google", "github", "yandex", "microsoft"].includes(account.provider)) return false;

        // Connecting this login to the signed-in account (Settings → Ways to sign in), not signing in.
        const linked = await linkToSignedInAccount(account.provider, account.providerAccountId);
        if (linked) return linked;

        let identity = await prisma.oAuthAccount.findUnique({
          where: {
            provider_providerAccountId: {
              provider: account.provider,
              providerAccountId: account.providerAccountId
            }
          },
          select: { user: { select: { id: true, role: true, active: true, deletedAt: true } } }
        });
        // A deleted account does not keep this provider login: it is cut, and the sign-in goes on as a new person.
        if (identity && holderState(identity.user) === "deleted") {
          await releaseDeletedIdentity(prisma, identity.user.id);
          identity = null;
        }
        if (identity) {
          if (holderState(identity.user) === "blocked") return false;
          // A login linked before signs in there, staff included (they linked it themselves after their password
          // check); two-factor applies as everywhere. Staff then work only in the admin panel (src/proxy.ts).
          const staff = identity.user.role !== "CUSTOMER";
          // Returning a path sends the person on to the authenticator step instead of signing them in.
          const started = await beginSignIn(identity.user.id, staff);
          if (!("twoFactor" in started)) return true;
          await rememberNextForTwoFactor();
          return `/login/2fa?ticket=${encodeURIComponent(started.twoFactor)}`;
        }

        const claims = profile && typeof profile === "object" ? profile as Record<string, unknown> : {};
        const email = normalizedEmail(
          user.email ?? claims.email ?? claims.default_email ?? claims.preferred_username
        );
        if (!email) throw new Error("OAuth provider did not return a usable email address.");

        // A new login never creates or takes over an account whose email is in use (staff or not): see oauthSignIn.
        const existingEmail = await prisma.user.findUnique({ where: { email }, select: { id: true, role: true } });
        if (oauthSignIn(null, existingEmail) === "refuse") {
          throw new Error("This email already has an account. Sign in with that account before linking OAuth.");
        }

        const nameValue = user.name ?? claims.name ?? claims.real_name ?? claims.display_name ?? claims.login;
        const name = typeof nameValue === "string" && nameValue.trim()
          ? nameValue.trim().slice(0, 100)
          : email;
        const passwordHash = await hash(randomBytes(32).toString("base64url"), 12);
        const created = await prisma.user.create({
          data: {
            name,
            email,
            passwordHash,
            // The provider vouches for the address; the random password is unknown to the person.
            passwordSet: false,
            emailVerifiedAt: new Date(),
            role: "CUSTOMER",
            oauthAccounts: {
              create: {
                provider: account.provider,
                providerAccountId: account.providerAccountId
              }
            }
          },
          select: { id: true }
        });
        await createSession(created.id);
        return true;
      }
    }
  };
}
