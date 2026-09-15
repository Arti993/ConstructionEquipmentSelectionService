import {
  createHmac,
  randomBytes,
  timingSafeEqual,
  scrypt as scryptCallback,
} from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { promisify } from "node:util";
const scrypt = promisify(scryptCallback);
let cachedSecret: string | undefined;
export function secret() {
  if (process.env.SESSION_SECRET) {
    if (process.env.SESSION_SECRET.length < 32)
      throw new Error("SESSION_SECRET must contain at least 32 characters");
    return process.env.SESSION_SECRET;
  }
  if (process.env.NODE_ENV === "production")
    throw new Error("SESSION_SECRET is required in production");
  if (!cachedSecret) {
    const dir = path.join(process.cwd(), ".data");
    mkdirSync(dir, { recursive: true });
    const file = path.join(dir, "session-secret");
    try {
      cachedSecret = readFileSync(file, "utf8");
    } catch {
      try {
        writeFileSync(file, randomBytes(48).toString("hex"), {
          flag: "wx",
          mode: 0o600,
        });
      } catch {}
      cachedSecret = readFileSync(file, "utf8");
    }
  }
  return cachedSecret;
}
function mac(value: string, key = secret()) {
  return createHmac("sha256", key).update(value).digest("base64url");
}
export function sign(payload: object, key?: string) {
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return body + "." + mac(body, key);
}
export function verify<T extends { exp: number }>(
  token: string,
  key?: string,
): T | undefined {
  const [body, signature, ...extra] = token.split(".");
  if (!body || !signature || extra.length) return;
  const expected = mac(body, key);
  const a = Buffer.from(signature),
    b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return;
  try {
    const parsed = JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
    if (typeof parsed.exp !== "number" || parsed.exp <= Date.now()) return;
    return parsed as T;
  } catch {
    return;
  }
}
export async function hashPassword(password: string) {
  const salt = randomBytes(16).toString("hex");
  const hash = (await scrypt(password, salt, 64)) as Buffer;
  return salt + ":" + hash.toString("hex");
}
export async function checkPassword(password: string, encoded: string) {
  const [salt, hex] = encoded.split(":");
  if (!salt || !hex) return false;
  const a = (await scrypt(password, salt, 64)) as Buffer,
    b = Buffer.from(hex, "hex");
  return a.length === b.length && timingSafeEqual(a, b);
}
export function tokenEquals(a: string, b: string) {
  const x = Buffer.from(a),
    y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}
export function sessionCookie(id: string) {
  return (
    "aq_session=" +
    sign({ id, exp: Date.now() + 7 * 86400000 }) +
    "; HttpOnly; SameSite=Lax; Path=/; Max-Age=604800" +
    (process.env.NODE_ENV === "production" ? "; Secure" : "")
  );
}
export function workspaceFromRequest(request: Request) {
  const token = request.headers
    .get("cookie")
    ?.split(";")
    .map((s) => s.trim())
    .find((s) => s.startsWith("aq_session="))
    ?.slice(11);
  const payload = token
    ? verify<{ id: string; exp: number }>(token)
    : undefined;
  if (payload && /^[a-zA-Z0-9_-]{1,80}$/.test(payload.id))
    return { id: payload.id, fresh: false };
  return { id: randomBytes(24).toString("base64url"), fresh: true };
}
