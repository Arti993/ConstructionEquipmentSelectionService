import { getStore } from "../../../server/storage.ts";
import { tokenEquals } from "../../../server/auth.ts";
import { handleMcp } from "../../../server/mcp.ts";
import { quota } from "../../../server/http.ts";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export async function POST(request: Request) {
  const token = process.env.MCP_API_KEY,
    workspaceId = process.env.MCP_WORKSPACE_ID;
  if (!token || !workspaceId)
    return Response.json({ error: "MCP is not configured" }, { status: 503 });
  const bearer =
    request.headers.get("authorization")?.replace(/^Bearer /i, "") ?? "";
  if (!tokenEquals(bearer, token))
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const store = await getStore();
    await quota(store, workspaceId, 200);
    return await handleMcp(request, store, workspaceId);
  } catch {
    return Response.json({ error: "MCP request failed" }, { status: 500 });
  }
}
export function GET() {
  return new Response(null, { status: 405, headers: { Allow: "POST" } });
}
