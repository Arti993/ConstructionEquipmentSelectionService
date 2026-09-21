import { getStore } from "../src/server/storage.ts";
import { processAll } from "../src/server/jobs.ts";
const store = await getStore();
let stopping = false;
process.on("SIGINT", () => {
  stopping = true;
});
process.on("SIGTERM", () => {
  stopping = true;
});
console.log("ConstructionEquipmentSelectionService worker ready");
while (!stopping) {
  await processAll(store);
  await store.mutate("system_monitor", (state) => {
    state.workerHeartbeat = new Date().toISOString();
  });
  await new Promise((resolve) => setTimeout(resolve, 750));
}
process.exit(0);
