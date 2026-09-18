import { z } from "zod";
import { api, jsonBody, quota, HttpError } from "../../../server/http.ts";
import { RowsSchema, parseText } from "../../../domain/estimate.ts";
import { createQuote, quoteTotals } from "../../../domain/quote.ts";
const input = z.object({
  name: z.string().trim().min(1).max(120),
  text: z.string().max(1_000_000).optional(),
  rows: RowsSchema.optional(),
});
export const GET = api(async ({ id, store }) => {
  const state = await store.read(id);
  return Response.json({
    quotes: state.quotes
      .map((quote) => ({
        id: quote.id,
        name: quote.name,
        createdAt: quote.createdAt,
        catalogVersion: quote.catalogVersion,
        ...quoteTotals(quote),
      }))
      .reverse(),
  });
});
export const POST = api(async ({ id, store, request }) => {
  const body = input.parse(await jsonBody(request));
  await quota(store, id);
  let rows;
  try {
    rows = body.rows ?? parseText(body.text ?? "");
  } catch (error) {
    throw new HttpError(
      400,
      error instanceof Error ? error.message : "Проверьте смету",
    );
  }
  const quote = await store.mutate(id, (state) => {
    const result = createQuote(
      body.name,
      rows,
      state.catalog.items,
      state.catalog.id,
    );
    state.quotes.push(result);
    state.quotes = state.quotes.slice(-100);
    state.events.push({
      id: result.id,
      quoteId: result.id,
      kind: "quote.created",
      at: new Date().toISOString(),
    });
    state.events = state.events.slice(-200);
    return result;
  });
  return Response.json({ quote, totals: quoteTotals(quote) }, { status: 201 });
});
