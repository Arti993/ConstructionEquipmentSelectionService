import { expect, it } from "vitest";
import { SqliteStore } from "./storage.ts";
it("isolates workspaces and rolls back failed mutations", async () => {
  const store = new SqliteStore(":memory:");
  await store.mutate("a", (state) => {
    state.catalog.name = "Private";
  });
  expect((await store.read("b")).catalog.name).not.toBe("Private");
  await expect(
    store.mutate("a", (state) => {
      state.catalog.name = "Broken";
      throw new Error("rollback");
    }),
  ).rejects.toThrow();
  expect((await store.read("a")).catalog.name).toBe("Private");
  store.close();
});
