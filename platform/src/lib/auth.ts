import { createHash, randomBytes } from "node:crypto";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { isAdminAccessActive } from "@/lib/admin-access";
import { prisma } from "@/lib/prisma";
import { loginPath } from "@/lib/safe-next";
import { STAFF_HINT_COOKIE, STAFF_SESSION_HOURS } from "@/lib/staff-area";

const SESSION_COOKIE = "tecsecure_session";
const ADMIN_ACCESS_COOKIE = "tecsecure_admin_access";
const SESSION_DAYS = 14;

export const adminModules = ["REQUESTS", "PROJECTS", "SERVICES", "PRODUCTS", "NEWS", "COMPANY", "USERS", "SUBSCRIPTIONS", "PAYMENTS", "CONTENT", "PORTFOLIO", "WALLET", "SYSTEM"] as const;
export type AdminModule = typeof adminModules[number];

export type AuthUser = {
  id: string;
  name: string;
  email: string;
  role: "CUSTOMER" | "STAFF" | "ADMIN" | "FOUNDER";
  permissions: AdminModule[];
};

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

/**
 * Starts a session. Staff (any staff role) get a shorter session that is the admin session itself: they sign in
 * on /login like everyone and stay in the admin panel (src/proxy.ts); the old separate 30-minute admin access
 * is gone. The `adminAccess` argument is kept for the callers' sake and no longer changes anything.
 */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export async function createSession(userId: string, adminAccess = false): Promise<void> {
  const account = await prisma.user.findUnique({ where: { id: userId }, select: { role: true } });
  const staff = account?.role === "STAFF" || account?.role === "ADMIN" || account?.role === "FOUNDER";
  const token = randomBytes(32).toString("base64url");
  const adminToken = staff ? randomBytes(32).toString("base64url") : null;
  const expiresAt = new Date(Date.now() + (staff ? STAFF_SESSION_HOURS * 60 * 60 * 1000 : SESSION_DAYS * 24 * 60 * 60 * 1000));
  const adminExpiresAt = staff ? expiresAt : null;
  await prisma.session.create({
    data: {
      tokenHash: hashToken(token),
      userId,
      expiresAt,
      adminAccessHash: adminToken ? hashToken(adminToken) : null,
      adminAccessExpiresAt: adminToken ? adminExpiresAt : null
    }
  });
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: expiresAt
  });
  // The hint lets the proxy send a staff session to /admin without a database call (it grants nothing).
  if (staff) cookieStore.set(STAFF_HINT_COOKIE, "1", { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", expires: expiresAt });
  else cookieStore.delete(STAFF_HINT_COOKIE);
  if (adminToken && adminExpiresAt) {
    cookieStore.set(ADMIN_ACCESS_COOKIE, adminToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      path: "/",
      expires: adminExpiresAt
    });
  } else {
    cookieStore.delete(ADMIN_ACCESS_COOKIE);
  }
}

export async function destroySession(): Promise<void> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (token) {
    await prisma.session.deleteMany({ where: { tokenHash: hashToken(token) } });
  }
  cookieStore.delete(SESSION_COOKIE);
  cookieStore.delete(ADMIN_ACCESS_COOKIE);
  // After signing out the person is an ordinary visitor again.
  cookieStore.delete(STAFF_HINT_COOKIE);
}

/**
 * Signs the account out everywhere except here. "Here" is the session in this request's own cookie, never an
 * id the client sends. Returns how many sessions ended, or null when this request has no session.
 */
export async function endOtherSessions(userId: string): Promise<number | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const current = hashToken(token);
  const own = await prisma.session.findFirst({ where: { tokenHash: current, userId }, select: { id: true } });
  if (!own) return null;
  const ended = await prisma.session.deleteMany({ where: { userId, tokenHash: { not: current } } });
  return ended.count;
}

/** This request's own session: its hash (never sent to the client) and when it was opened. */
export async function currentSession(userId: string): Promise<{ hash: string; createdAt: Date } | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const hash = hashToken(token);
  const session = await prisma.session.findFirst({ where: { tokenHash: hash, userId, expiresAt: { gt: new Date() } }, select: { createdAt: true } });
  return session ? { hash, createdAt: session.createdAt } : null;
}

/** How many other signed-in sessions the account has besides this one. */
export async function countOtherSessions(userId: string): Promise<number> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  return prisma.session.count({ where: { userId, expiresAt: { gt: new Date() }, ...(token ? { tokenHash: { not: hashToken(token) } } : {}) } });
}

/**
 * The signed-in user, looked up once per server render (the layout and the page used to ask separately).
 * Outside a render, as in route handlers, every call reads the session again.
 */
export const getCurrentUser = cache(async (): Promise<AuthUser | null> => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;

  const session = await prisma.session.findUnique({
    where: { tokenHash: hashToken(token) },
    select: {
      expiresAt: true,
      user: {
        select: { id: true, name: true, email: true, role: true, active: true, deletedAt: true, permissions: true }
      }
    }
  });

  if (!session || session.expiresAt <= new Date() || !session.user.active || session.user.deletedAt) {
    if (session) {
      await prisma.session.deleteMany({ where: { tokenHash: hashToken(token) } });
    }
    return null;
  }

  return {
    id: session.user.id,
    name: session.user.name,
    email: session.user.email,
    role: session.user.role,
    permissions: Array.isArray(session.user.permissions)
      ? session.user.permissions.filter((value): value is AdminModule => typeof value === "string" && adminModules.includes(value as AdminModule))
      : []
  };
});

export async function requireUser(returnTo?: string): Promise<AuthUser> {
  const user = await getCurrentUser();
  if (!user) redirect(loginPath(returnTo));
  return user;
}

export async function requireAdminPage(): Promise<AuthUser> {
  const user = await getCurrentUser();
  // Through the route that also clears a stale staff hint, so the proxy cannot bounce the browser back here.
  if (!user) redirect("/api/auth/leave-staff?to=login");
  if (user.role === "CUSTOMER") redirect("/api/auth/leave-staff?to=portal");
  if (!(await hasAdminAccess())) redirect("/api/auth/leave-staff?to=login");
  return user;
}

/**
 * The staff member behind the staff Mini App, or null when there is no staff session or its 30-minute admin
 * access has lapsed. Unlike requireAdminPage it does not redirect: the app signs in again from Telegram.
 */
export async function getStaffAppUser(): Promise<AuthUser | null> {
  const user = await getCurrentUser();
  if (!user || user.role === "CUSTOMER") return null;
  return (await hasAdminAccess()) ? user : null;
}

/**
 * Staff now sign in for the admin panel only (a 12-hour staff session, see createSession), so the session and
 * the role are the whole check; the old separate 30-minute admin access no longer gates anything.
 */
async function hasAdminAccess(): Promise<boolean> {
  return true;
}

export async function requireAdminApi(): Promise<AuthUser | Response> {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "Kirish talab qilinadi." }, { status: 401 });
  if (user.role !== "ADMIN" && user.role !== "FOUNDER") {
    return Response.json({ error: "Bu amal uchun ruxsat yo‘q." }, { status: 403 });
  }
  if (!(await hasAdminAccess())) return Response.json({ error: "Admin paneliga qayta kirish talab qilinadi." }, { status: 401 });
  return user;
}

export async function requireModuleApi(module: AdminModule): Promise<AuthUser | Response> {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "Kirish talab qilinadi." }, { status: 401 });
  if (user.role !== "FOUNDER" && user.role !== "ADMIN" && (user.role !== "STAFF" || !user.permissions.includes(module))) {
    return Response.json({ error: "Bu bo‘lim uchun ruxsat yo‘q." }, { status: 403 });
  }
  if (!(await hasAdminAccess())) return Response.json({ error: "Admin paneliga qayta kirish talab qilinadi." }, { status: 401 });
  return user;
}

/** Kept for the old "leave the admin panel" beacon; staff no longer leave the admin panel, so it changes nothing. */
export async function endAdminAccess(): Promise<void> {
  return;
}

export async function requireOperationsApi(): Promise<AuthUser | Response> {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "Kirish talab qilinadi." }, { status: 401 });
  if (user.role !== "FOUNDER" && user.role !== "ADMIN" && user.role !== "STAFF") {
    return Response.json({ error: "Bu amal uchun ruxsat yo‘q." }, { status: 403 });
  }
  if (!(await hasAdminAccess())) return Response.json({ error: "Admin paneliga qayta kirish talab qilinadi." }, { status: 401 });
  return user;
}

export function isResponse(value: AuthUser | Response): value is Response {
  return value instanceof Response;
}
