import { getStore } from "../../../server/storage.ts";
export const dynamic = "force-dynamic";
export async function GET() {
  try {
    const store = await getStore();
    const state = await store.read("system_monitor");
    const heartbeat = state.workerHeartbeat;
    return Response.json(
      {
        status: "ok",
        storage: process.env.DATABASE_URL ? "postgresql" : "sqlite",
        worker:
          heartbeat && Date.now() - Date.parse(heartbeat) < 30000
            ? "online"
            : "not_detected",
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return Response.json(
      { status: "unavailable" },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}
