import { randomUUID } from "node:crypto";
import type { Store, Workspace, Job } from "./storage.ts";
import type { EstimateRow } from "../domain/estimate.ts";
import { createQuote } from "../domain/quote.ts";
export function enqueue(
  state: Workspace,
  key: string,
  name: string,
  rows: EstimateRow[],
) {
  const old = state.jobs.find((job) => job.key === key);
  if (old) return old;
  const job: Job = {
    id: randomUUID(),
    key,
    name,
    rows,
    status: "pending" as const,
    processed: 0,
    attempts: 0,
    createdAt: new Date().toISOString(),
    catalog: structuredClone(state.catalog),
  };
  state.jobs.push(job);
  state.jobs = state.jobs.slice(-20);
  return job;
}
export async function processBatch(
  store: Store,
  workspaceId: string,
  batchSize = 50,
) {
  return store.mutate(workspaceId, (state) => {
    const job = state.jobs.find(
      (job) => job.status === "pending" || job.status === "running",
    );
    if (!job) return false;
    job.status = "running";
    let quote = state.quotes.find((q) => q.id === job.quoteId);
    if (!quote) {
      quote = createQuote(job.name, [], job.catalog.items, job.catalog.id);
      job.quoteId = quote.id;
      state.quotes.push(quote);
      state.quotes = state.quotes.slice(-100);
    }
    const rows = job.rows.slice(job.processed, job.processed + batchSize);
    const batch = createQuote(
      job.name,
      rows,
      job.catalog.items,
      job.catalog.id,
    );
    quote.lines.push(...batch.lines);
    job.processed += rows.length;
    quote.processing = { processed: job.processed, total: job.rows.length };
    quote.updatedAt = new Date().toISOString();
    if (job.processed >= job.rows.length) {
      job.status = "done";
      delete quote.processing;
      state.events.push({
        id: job.id,
        quoteId: quote.id,
        kind: "quote.created",
        at: quote.updatedAt,
      });
      state.events = state.events.slice(-200);
    }
    return true;
  });
}
export async function processAll(store: Store) {
  for (const id of await store.ids()) {
    try {
      await processBatch(store, id);
    } catch {
      await store.mutate(id, (state) => {
        const job = state.jobs.find(
          (j) => j.status === "pending" || j.status === "running",
        );
        if (job) {
          job.attempts++;
          job.error = "Не удалось обработать пакет";
          if (job.attempts >= 3) job.status = "failed";
        }
      });
    }
  }
}
