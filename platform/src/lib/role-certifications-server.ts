import { cache } from "react";
import { prisma } from "./prisma";
import { ROLE_CERTIFICATIONS, mergeRoleCertification, type RoleCertification } from "./role-certifications";

/**
 * The certificates as staff last edited them: each code certificate with its stored edit laid over it.
 * Read once per render. Before the table exists (or if it cannot be read) the code's versions are used,
 * so certificate pages never fail because of the editor.
 */
export const loadRoleCertifications = cache(async (): Promise<RoleCertification[]> => {
  const rows = await prisma.roleCertification.findMany({ select: { slug: true, status: true, data: true } }).catch(() => []);
  const bySlug = new Map(rows.map(row => [row.slug, row]));
  return ROLE_CERTIFICATIONS.map(base => {
    const row = bySlug.get(base.slug);
    return row ? mergeRoleCertification(base, row.data, row.status) : base;
  });
});

export async function loadRoleCertification(slug: string): Promise<RoleCertification | undefined> {
  return (await loadRoleCertifications()).find(cert => cert.slug === slug);
}
