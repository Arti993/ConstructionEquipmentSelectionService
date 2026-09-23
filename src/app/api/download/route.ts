import { verify } from "../../../server/auth.ts";
import { getStore } from "../../../server/storage.ts";
import { quoteDocx } from "../../../server/export.ts";
export async function GET(request: Request) {
  const raw = new URL(request.url).searchParams.get("token") ?? "";
  const token = verify<{ workspaceId: string; quoteId: string; exp: number }>(
    raw,
  );
  if (!token)
    return Response.json(
      { error: "Ссылка истекла или недействительна" },
      { status: 401 },
    );
  const quote = (await (await getStore()).read(token.workspaceId)).quotes.find(
    (q) => q.id === token.quoteId,
  );
  if (!quote) return Response.json({ error: "КП не найдено" }, { status: 404 });
  if (quote.processing)
    return Response.json({ error: "КП ещё обрабатывается" }, { status: 409 });
  return new Response(new Uint8Array(await quoteDocx(quote)), {
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "Content-Disposition": 'attachment; filename="proposal.docx"',
      "Cache-Control": "no-store",
      "Referrer-Policy": "no-referrer",
    },
  });
}
