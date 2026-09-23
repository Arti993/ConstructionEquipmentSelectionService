import { api, quota, HttpError } from "../../../server/http.ts";
import { hybridSearch } from "../../../server/rag.ts";
export const GET = api(async ({ id, store, request }) => {
  const query = new URL(request.url).searchParams.get("q")?.trim() ?? "";
  if (!query || query.length > 500)
    throw new HttpError(400, "Запрос должен содержать от 1 до 500 символов");
  await quota(store, id);
  const state = await store.read(id);
  try {
    return Response.json(await hybridSearch(id, state.catalog, query));
  } catch {
    throw new HttpError(502, "Семантический поиск недоступен");
  }
});
