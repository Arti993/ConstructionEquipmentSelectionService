import { expect, it } from "vitest";
import { SqliteStore } from "./storage.ts";
import { handleMcp } from "./mcp.ts";
it("serves its declared tools through the MCP transport", async () => {
  const store = new SqliteStore(":memory:");
  const response = await handleMcp(
    new Request("http://localhost/api/mcp", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json, text/event-stream",
        "Mcp-Protocol-Version": "2025-03-26",
      },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "tools/list",
        params: {},
      }),
    }),
    store,
    "mcp-test",
  );
  expect(response.status).toBe(200);
  const data = await response.json();
  expect(data.result.tools.map((tool: { name: string }) => tool.name)).toEqual([
    "catalog_search",
    "create_proposal",
    "proposal_status",
    "proposal_export",
  ]);
  store.close();
});
