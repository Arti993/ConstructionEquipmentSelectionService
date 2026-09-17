import { randomUUID } from "node:crypto";
import { z } from "zod";
import { api, jsonBody, HttpError } from "../../../server/http.ts";
import { CatalogSchema } from "../../../domain/catalog.ts";
const input = z.union([
  z.object({ name: z.string().min(1).max(120), items: CatalogSchema }),
  z.object({ restoreId: z.string().min(1).max(80) }),
]);
export const GET = api(async ({ id, store }) => {
  const state = await store.read(id);
  return Response.json({
    catalog: state.catalog,
    versions: state.versions.map(({ items, ...version }) => ({
      ...version,
      count: items.length,
    })),
  });
});
export const POST = api(async ({ id, store, request }) => {
  const body = input.parse(await jsonBody(request));
  const catalog = await store.mutate(id, (state) => {
    let next;
    if ("restoreId" in body) {
      const previous = state.versions.find((v) => v.id === body.restoreId);
      if (!previous) throw new HttpError(404, "Версия не найдена");
      next = {
        ...previous,
        id: randomUUID(),
        createdAt: new Date().toISOString(),
      };
    } else
      next = {
        id: randomUUID(),
        createdAt: new Date().toISOString(),
        name: body.name,
        items: body.items,
      };
    state.versions.unshift(state.catalog);
    state.versions = state.versions.slice(0, 10);
    state.catalog = next;
    return next;
  });
  return Response.json({ catalog });
});
