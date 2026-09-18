import { z } from "zod";
import { api, HttpError, jsonBody } from "../../../../server/http.ts";
import { quoteTotals, confirmLine } from "../../../../domain/quote.ts";
const input = z.object({
  lineId: z.string().uuid().optional(),
  productId: z.string().max(64).optional(),
  discountBps: z.number().int().min(0).max(10000).optional(),
  vatBps: z.number().int().min(0).max(10000).optional(),
  deliveryKopecks: z.number().int().min(0).max(100_000_000).optional(),
  leadTimeDays: z.number().int().min(0).max(365).optional(),
  validityDays: z.number().int().min(1).max(90).optional(),
});
function quoteId(request: Request) {
  return new URL(request.url).pathname.split("/").at(-1);
}
export const GET = api(async ({ id, store, request }) => {
  const quote = (await store.read(id)).quotes.find(
    (q) => q.id === quoteId(request),
  );
  if (!quote) throw new HttpError(404, "КП не найдено");
  return Response.json({ quote, totals: quoteTotals(quote) });
});
export const PATCH = api(async ({ id, store, request }) => {
  const body = input.parse(await jsonBody(request));
  const quote = await store.mutate(id, (state) => {
    const quote = state.quotes.find((q) => q.id === quoteId(request));
    if (!quote) throw new HttpError(404, "КП не найдено");
    if (body.lineId) {
      const product = quote.lines
        .find((line) => line.id === body.lineId)
        ?.candidates.find((p) => p.id === body.productId);
      if (!product)
        throw new HttpError(
          409,
          "Версия каталога недоступна для подтверждения. Создайте новое КП.",
        );
      try {
        confirmLine(quote, body.lineId, product);
      } catch (error) {
        throw new HttpError(400, (error as Error).message);
      }
    }
    if (body.discountBps !== undefined) quote.discountBps = body.discountBps;
    if (body.vatBps !== undefined) quote.vatBps = body.vatBps;
    for (const key of [
      "deliveryKopecks",
      "leadTimeDays",
      "validityDays",
    ] as const) {
      if (body[key] !== undefined) quote[key] = body[key];
    }
    quote.updatedAt = new Date().toISOString();
    quote.audit.push({ at: quote.updatedAt, action: "updated" });
    return quote;
  });
  return Response.json({ quote, totals: quoteTotals(quote) });
});
