import { z } from "zod";
import { api, jsonBody, quota, HttpError } from "../../../server/http.ts";
import { answerQuestion } from "../../../server/agent.ts";
const input = z.object({
  question: z.string().trim().min(1).max(2000),
  quoteId: z.string().uuid().optional(),
});
export const POST = api(async ({ id, store, request }) => {
  const body = input.parse(await jsonBody(request));
  await quota(store, id, 100);
  const state = await store.read(id),
    quote = state.quotes.find((q) => q.id === body.quoteId);
  if (body.quoteId && !quote) throw new HttpError(404, "КП не найдено");
  try {
    return Response.json(
      await answerQuestion(body.question, state.catalog.items, quote),
    );
  } catch {
    throw new HttpError(
      502,
      "Ассистент недоступен. Каталог и расчёт КП продолжают работать.",
    );
  }
});
