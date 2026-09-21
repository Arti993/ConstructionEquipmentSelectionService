import { z } from "zod";
import { api, jsonBody, quota, HttpError } from "../../../server/http.ts";
import { RowsSchema, parseText } from "../../../domain/estimate.ts";
import { enqueue } from "../../../server/jobs.ts";
const input = z.object({
  key: z.string().uuid(),
  name: z.string().trim().min(1).max(120),
  rows: RowsSchema.optional(),
  text: z.string().max(1000000).optional(),
});
export const POST = api(async ({ id, store, request }) => {
  const body = input.parse(await jsonBody(request));
  await quota(store, id, 100);
  let rows;
  try {
    rows = body.rows ?? parseText(body.text ?? "");
  } catch (error) {
    throw new HttpError(400, (error as Error).message);
  }
  const job = await store.mutate(id, (state) =>
    enqueue(state, body.key, body.name, rows),
  );
  return Response.json(
    {
      job: {
        id: job.id,
        status: job.status,
        processed: job.processed,
        total: job.rows.length,
        quoteId: job.quoteId,
      },
    },
    { status: 202 },
  );
});
