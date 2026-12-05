"use client";

/**
 * Used to lock the separate admin access when a staff member left the admin panel. Staff now sign in for the
 * admin panel only and are kept there (src/proxy.ts), so there is nothing to lock; kept so pages need no edit.
 */
export function AdminSecurityBoundary() {
  return null;
}
