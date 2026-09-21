import { api, HttpError } from "../../../../server/http.ts";
export const GET = api(async ({ id, store, request }) => {
  const jobId = new URL(request.url).pathname.split("/").at(-1);
  const job = (await store.read(id)).jobs.find((job) => job.id === jobId);
  if (!job) throw new HttpError(404, "Задача не найдена");
  return Response.json({
    job: {
      id: job.id,
      status: job.status,
      processed: job.processed,
      total: job.rows.length,
      quoteId: job.quoteId,
      error: job.error,
    },
  });
});
