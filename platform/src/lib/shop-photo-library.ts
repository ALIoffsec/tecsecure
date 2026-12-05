/**
 * "Pick from the site's photos": a seller may put on a listing a photo that already shows on the public site
 * (a published product of the Tecsecure catalogue, or a seller product staff approved), besides their own
 * uploads. The photo is linked by its media id, never copied, so no disk is used twice; public photos are never
 * deleted by any cleanup (lib/media-maintenance.ts only removes private receipts). Private files (receipts,
 * documents) and other shops' photos still waiting for review can never be picked. Pure parts tested alone.
 */
import { Prisma } from "@prisma/client";
import { prisma } from "./prisma";

export type PhotoAsset = { id: string; ownerId: string | null; private: boolean; mimeType: string };

/** Whether a seller may put this file on a listing: a public image they uploaded, or one in the site's library. */
export function photoAllowed(asset: PhotoAsset | undefined, sellerId: string, inLibrary: boolean): boolean {
  if (!asset || asset.private || !asset.mimeType.startsWith("image/")) return false;
  return asset.ownerId === sellerId || inLibrary;
}

/** The site library first shows photos of products whose name shares words with what the seller is typing. */
export function rankLibrary<T extends { productName: string }>(items: T[], typing: string): T[] {
  const words = typing.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(word => word.length >= 3);
  if (!words.length) return items;
  const score = (item: T) => words.filter(word => item.productName.toLowerCase().includes(word)).length;
  return [...items].sort((a, b) => score(b) - score(a));
}

const LIBRARY_WHERE = Prisma.sql`p.status = 'PUBLISHED' AND (p."shopId" IS NULL OR p.moderation = 'APPROVED')`;

/** Which of these media ids appear on a published, approved product (the site library). */
export async function libraryIds(ids: string[]): Promise<Set<string>> {
  if (!ids.length) return new Set();
  const rows = await prisma.$queryRaw<{ id: string }[]>`
    SELECT DISTINCT m.id FROM "Product" p CROSS JOIN LATERAL jsonb_array_elements_text(COALESCE(p.media::jsonb, '[]'::jsonb)) AS m(id)
    WHERE ${LIBRARY_WHERE} AND m.id IN (${Prisma.join(ids)})`;
  return new Set(rows.map(row => row.id));
}

/** Every photo on a listing must be allowed (own public upload or the site library); no repeats. */
export async function photosAllowed(sellerId: string, ids: string[]): Promise<boolean> {
  const unique = [...new Set(ids)];
  if (unique.length !== ids.length) return false;
  const [assets, library] = await Promise.all([
    prisma.mediaAsset.findMany({ where: { id: { in: unique } }, select: { id: true, ownerId: true, private: true, mimeType: true } }),
    libraryIds(unique)
  ]);
  const byId = new Map(assets.map(asset => [asset.id, asset]));
  return unique.every(id => photoAllowed(byId.get(id), sellerId, library.has(id)));
}

/** The site library for the picker: photos of published, approved products, found by name, model or brand. */
export async function searchLibrary(query: string, typing: string, limit = 60) {
  const text = query.trim().slice(0, 80);
  const like = `%${text.replace(/[\%_]/g, match => `\${match}`)}%`;
  const rows = await prisma.$queryRaw<{ id: string; productName: string }[]>`
    SELECT DISTINCT ON (m.id) m.id AS id, p.name AS "productName"
    FROM "Product" p
    CROSS JOIN LATERAL jsonb_array_elements_text(COALESCE(p.media::jsonb, '[]'::jsonb)) AS m(id)
    JOIN "MediaAsset" a ON a.id = m.id AND a.private = false AND a."mimeType" LIKE 'image/%'
    WHERE ${LIBRARY_WHERE} ${text ? Prisma.sql`AND (p.name ILIKE ${like} OR p.model ILIKE ${like} OR p.brand ILIKE ${like})` : Prisma.empty}
    ORDER BY m.id
    LIMIT 400`;
  return rankLibrary(rows, typing || text).slice(0, limit);
}
