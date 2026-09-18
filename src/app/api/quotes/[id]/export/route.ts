import { api, HttpError } from "../../../../../server/http.ts";
import { quoteCsv, quoteDocx } from "../../../../../server/export.ts";
export const GET = api(async ({ id, store, request }) => {
  const url = new URL(request.url),
    quoteId = url.pathname.split("/").at(-2);
  const quote = (await store.read(id)).quotes.find((q) => q.id === quoteId);
  if (!quote) throw new HttpError(404, "КП не найдено");
  if (quote.processing) throw new HttpError(409, "КП ещё обрабатывается");
  const format = url.searchParams.get("format") ?? "docx";
  if (!["csv", "docx"].includes(format))
    throw new HttpError(400, "Неверный формат");
  const body =
    format === "csv" ? quoteCsv(quote) : new Uint8Array(await quoteDocx(quote));
  return new Response(body, {
    headers: {
      "Content-Type":
        format === "csv"
          ? "text/csv; charset=utf-8"
          : "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "Content-Disposition": 'attachment; filename="proposal.' + format + '"',
    },
  });
});
