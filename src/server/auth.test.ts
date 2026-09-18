import { expect, it } from "vitest";
import { sign, verify, hashPassword, checkPassword } from "./auth.ts";
const key = "a".repeat(48);
it("rejects modified and expired session tokens", () => {
  const token = sign({ id: "one", exp: Date.now() + 10000 }, key);
  expect(verify<{ id: string; exp: number }>(token, key)?.id).toBe("one");
  expect(verify(token + "x", key)).toBeUndefined();
  expect(verify(sign({ id: "one", exp: 1 }, key), key)).toBeUndefined();
});
it("stores salted password hashes and checks passwords", async () => {
  const hash = await hashPassword("correct horse battery staple");
  expect(hash).not.toContain("correct");
  expect(await checkPassword("correct horse battery staple", hash)).toBe(true);
  expect(await checkPassword("wrong password", hash)).toBe(false);
});
