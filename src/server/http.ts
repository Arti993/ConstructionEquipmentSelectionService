import { randomUUID } from "node:crypto";
import { ZodError } from "zod";
import { getStore, type Store } from "./storage.ts";
import { workspaceFromRequest, sessionCookie } from "./auth.ts";
export class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}
export interface Context {
  id: string;
  store: Store;
  request: Request;
}
export function api(handler: (ctx: Context) => Promise<Response>) {
  return async (request: Request) => {
    let session: { id: string; fresh: boolean } | undefined;
    try {
      if (!["GET", "HEAD", "OPTIONS"].includes(request.method)) {
        const origin = request.headers.get("origin");
        const url = new URL(request.url);
        const expectedOrigin =
          process.env.APP_ORIGIN ||
          url.protocol + "//" + (request.headers.get("host") ?? url.host);
        if (origin && origin !== expectedOrigin) {
          console.warn("[csrf] rejected origin", { origin, expectedOrigin });
          throw new HttpError(403, "Cross-origin request rejected");
        }
      }
      session = workspaceFromRequest(request);
      const response = await handler({
        id: session.id,
        store: await getStore(),
        request,
      });
      response.headers.set("Cache-Control", "no-store");
      if (session.fresh && !response.headers.has("Set-Cookie"))
        response.headers.append("Set-Cookie", sessionCookie(session.id));
      return response;
    } catch (error) {
      if (error instanceof ZodError)
        return Response.json(
          {
            error: "Проверьте входные данные",
            details: error.issues.map(
              (i) => i.path.join(".") + ": " + i.message,
            ),
          },
          { status: 400 },
        );
      if (error instanceof HttpError)
        return Response.json(
          { error: error.message },
          { status: error.status },
        );
      const reference = randomUUID();
      console.error("request_error", reference, error);
      return Response.json(
        { error: "Не удалось выполнить запрос", reference },
        { status: 500 },
      );
    }
  };
}
export async function jsonBody(request: Request) {
  if (!request.headers.get("content-type")?.includes("application/json"))
    throw new HttpError(415, "Expected application/json");
  if (Number(request.headers.get("content-length") ?? 0) > 1_000_000)
    throw new HttpError(413, "Request too large");
  const text = await request.text();
  if (Buffer.byteLength(text) > 1_000_000)
    throw new HttpError(413, "Request too large");
  try {
    return JSON.parse(text);
  } catch {
    throw new HttpError(400, "Invalid JSON");
  }
}
export async function quota(store: Store, id: string, max = 100) {
  await store.mutate(id, (state) => {
    const now = Date.now();
    state.usage = state.usage.filter((at) => at > now - 3600000);
    if (state.usage.length >= max)
      throw new HttpError(429, "Достигнут часовой лимит запросов");
    state.usage.push(now);
  });
}
