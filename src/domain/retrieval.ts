import type { Product } from "./catalog.ts";
import { normalize } from "./normalize.ts";
import { compatible } from "./match.ts";
export function searchCatalog(query: string, items: Product[], limit = 6) {
  const spec = normalize(query);
  const tokens =
    query
      .toLowerCase()
      .replace(/ё/g, "е")
      .match(/[a-zа-я0-9]+/g) ?? [];
  if (!tokens.length) return [];
  return items
    .filter((item) => compatible(spec, item.spec))
    .map((item) => {
      const name = item.name.toLowerCase().replace(/ё/g, "е");
      const score = tokens.reduce(
            (sum, token) => sum + (name.includes(token) ? 1 : 0),
            0,
          ) / tokens.length;
      return { item, score };
    })
    .filter((hit) => hit.score >= 0.25)
    .sort((a, b) => b.score - a.score || a.item.id.localeCompare(b.item.id))
    .slice(0, limit);
}
