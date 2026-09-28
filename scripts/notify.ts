import { getStore } from "../src/server/storage.ts";
if (!process.env.N8N_WEBHOOK_URL)
  throw new Error("Configure N8N_WEBHOOK_URL before delivering events");
const store = await getStore();
for (const workspaceId of await store.ids()) {
  const events = (await store.read(workspaceId)).events.filter(
    (event) => !event.deliveredAt,
  );
  for (const event of events) {
    const response = await fetch(process.env.N8N_WEBHOOK_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Idempotency-Key": event.id,
        ...(process.env.N8N_WEBHOOK_TOKEN
          ? { Authorization: "Bearer " + process.env.N8N_WEBHOOK_TOKEN }
          : {}),
      },
      body: JSON.stringify({
        eventId: event.id,
        type: event.kind,
        quoteId: event.quoteId,
        at: event.at,
      }),
      signal: AbortSignal.timeout(10000),
    });
    if (!response.ok)
      throw new Error("Notification endpoint rejected an event");
    await store.mutate(workspaceId, (state) => {
      const current = state.events.find((item) => item.id === event.id);
      if (current) current.deliveredAt = new Date().toISOString();
    });
  }
}
console.log("Pending events delivered");
