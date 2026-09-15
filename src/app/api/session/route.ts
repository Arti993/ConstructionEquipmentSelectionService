import { randomUUID } from "node:crypto";
import { z } from "zod";
import { api, jsonBody, quota, HttpError } from "../../../server/http.ts";
import {
  hashPassword,
  checkPassword,
  sessionCookie,
} from "../../../server/auth.ts";
const input = z.object({
  action: z.enum(["register", "login", "logout"]),
  email: z.string().email().max(254).optional(),
  password: z.string().min(12).max(128).optional(),
});
export const GET = api(async ({ id }) => Response.json({ workspaceId: id }));
export const POST = api(async ({ id, store, request }) => {
  const body = input.parse(await jsonBody(request));
  await quota(store, id, 30);
  if (body.action === "logout") {
    const response = Response.json({ ok: true });
    response.headers.set("Set-Cookie", sessionCookie(randomUUID()));
    return response;
  }
  if (!body.email || !body.password)
    throw new HttpError(400, "Укажите email и пароль от 12 символов");
  const email = body.email.toLowerCase();
  const found = await store.user(email);
  if (body.action === "register") {
    if (found)
      throw new HttpError(409, "Невозможно зарегистрировать этот адрес");
    const user = {
      email,
      passwordHash: await hashPassword(body.password),
      workspaceId: randomUUID(),
    };
    try {
      await store.createUser(user);
    } catch {
      throw new HttpError(409, "Невозможно зарегистрировать этот адрес");
    }
    const response = Response.json({ ok: true, email });
    response.headers.set("Set-Cookie", sessionCookie(user.workspaceId));
    return response;
  }
  if (!found || !(await checkPassword(body.password, found.passwordHash)))
    throw new HttpError(401, "Неверный email или пароль");
  const response = Response.json({ ok: true, email });
  response.headers.set("Set-Cookie", sessionCookie(found.workspaceId));
  return response;
});
