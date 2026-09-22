import manifest from "../../package.json" with { type: "json" };
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { z } from "zod";
import { randomUUID } from "node:crypto";
import type { Store } from "./storage.ts";
import { parseText } from "../domain/estimate.ts";
import { searchCatalog } from "../domain/retrieval.ts";
import { enqueue } from "./jobs.ts";
import { sign } from "./auth.ts";
export async function handleMcp(
  request: Request,
  store: Store,
  workspaceId: string,
) {
  const server = new McpServer({
    name: "construction-equipment-selection-service",
    version: manifest.version,
  });
  const text = (value: unknown) => ({
    content: [{ type: "text" as const, text: JSON.stringify(value) }],
  });
  server.registerTool(
    "catalog_search",
    {
      description:
        "Search the workspace construction equipment catalogue. Results are candidates, not automatic substitutions.",
      inputSchema: { query: z.string().min(1).max(500) },
    },
    async ({ query }) =>
      text(searchCatalog(query, (await store.read(workspaceId)).catalog.items)),
  );
  server.registerTool(
    "create_proposal",
    {
      description:
        "Create a background quotation job. Quantity and units are required; ambiguous items remain unpriced.",
      inputSchema: {
        name: z.string().min(1).max(120),
        estimate: z.string().min(1).max(100000),
        key: z.string().uuid(),
      },
    },
    async ({ name, estimate, key }) => {
      const rows = parseText(estimate);
      const job = await store.mutate(workspaceId, (state) =>
        enqueue(state, key, name, rows),
      );
      return text({ jobId: job.id, status: job.status });
    },
  );
  server.registerTool(
    "proposal_status",
    {
      description: "Get progress of a proposal job from this workspace.",
      inputSchema: { jobId: z.string().uuid() },
    },
    async ({ jobId }) => {
      const job = (await store.read(workspaceId)).jobs.find(
        (j) => j.id === jobId,
      );
      return text(
        job
          ? {
              status: job.status,
              processed: job.processed,
              total: job.rows.length,
              quoteId: job.quoteId,
            }
          : { error: "not_found" },
      );
    },
  );
  server.registerTool(
    "proposal_export",
    {
      description:
        "Create a download link valid for five minutes for this workspace's proposal.",
      inputSchema: { quoteId: z.string().uuid() },
    },
    async ({ quoteId }) => {
      const quote = (await store.read(workspaceId)).quotes.find(
        (q) => q.id === quoteId,
      );
      if (!quote) return text({ error: "not_found" });
      if (quote.processing) return text({ error: "processing" });
      const token = sign({
        workspaceId,
        quoteId,
        exp: Date.now() + 300000,
        nonce: randomUUID(),
      });
      return text({
        path: "/api/download?token=" + encodeURIComponent(token),
        expiresInSeconds: 300,
      });
    },
  );
  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
  });
  await server.connect(transport);
  return transport.handleRequest(request);
}
