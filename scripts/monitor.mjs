import { mkdir, readFile, writeFile } from "node:fs/promises";
if (!process.env.HEALTHCHECK_URL) throw new Error("Set HEALTHCHECK_URL");
await mkdir(".data", { recursive: true });
let previous = { incident: false };
try {
  previous = JSON.parse(await readFile(".data/monitor.json", "utf8"));
} catch {}
let healthy = false;
try {
  const response = await fetch(process.env.HEALTHCHECK_URL, {
    signal: AbortSignal.timeout(10000),
  });
  const body = await response.json();
  healthy = response.ok && body.status === "ok" && body.worker === "online";
} catch {}
const incident = !healthy;
if (incident !== previous.incident && process.env.ALERT_WEBHOOK_URL) {
  const response = await fetch(process.env.ALERT_WEBHOOK_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      service: "construction-equipment-selection-service",
      event: incident ? "outage" : "recovery",
      at: new Date().toISOString(),
    }),
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) throw new Error("Alert endpoint rejected the event");
}
await writeFile(
  ".data/monitor.json",
  JSON.stringify({ incident, checkedAt: new Date().toISOString() }),
);
console.log(healthy ? "healthy" : "unhealthy");
if (incident) process.exitCode = 1;
