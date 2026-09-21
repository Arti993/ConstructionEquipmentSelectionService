import { expect, it } from "vitest";
import { SqliteStore } from "./storage.ts";
import { enqueue, processBatch } from "./jobs.ts";
it("reuses idempotency keys and resumes committed batches", async () => {
  const store = new SqliteStore(":memory:");
  const rows = Array.from({ length: 121 }, () => ({
    name: "Бетономешалка электрическая 160 л 230 В стандарт",
    quantityMilli: 1000,
    unit: "pcs" as const,
  }));
  await store.mutate("org", (state) => {
    enqueue(state, "key", "Large estimate", rows);
    enqueue(state, "key", "Duplicate", rows);
  });
  expect((await store.read("org")).jobs).toHaveLength(1);
  await processBatch(store, "org");
  expect((await store.read("org")).jobs[0].processed).toBe(50);
  expect((await store.read("org")).quotes[0].processing).toEqual({
    processed: 50,
    total: 121,
  });
  await processBatch(store, "org");
  await processBatch(store, "org");
  const state = await store.read("org");
  expect(state.jobs[0].status).toBe("done");
  expect(state.quotes[0].processing).toBeUndefined();
  expect(state.quotes[0].lines).toHaveLength(121);
  await processBatch(store, "org");
  expect((await store.read("org")).quotes).toHaveLength(1);
  store.close();
});
