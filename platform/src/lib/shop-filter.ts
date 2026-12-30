/**
 * The catalog's category list shows a fixed number of categories and folds the rest under "Yana N ta".
 * The category the visitor is looking at is never folded away: it joins the visible ones.
 */
export function splitCategories<T extends { slug: string }>(list: readonly T[], selected?: string, limit = 8): { shown: T[]; more: T[] } {
  if (list.length <= limit) return { shown: [...list], more: [] };
  const shown = list.slice(0, limit);
  const more = list.slice(limit);
  const at = selected ? more.findIndex(item => item.slug === selected) : -1;
  if (at >= 0) shown.push(...more.splice(at, 1));
  return { shown, more };
}
