import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
const base = process.env.TEST_BASE_URL ?? "http://127.0.0.1:3000";
if (!["127.0.0.1", "localhost", "[::1]"].includes(new URL(base).hostname))
  throw new Error("Smoke checks are restricted to localhost");
let passed = 0;
function check(condition, label) {
  assert.ok(condition, label);
  passed++;
  console.log("PASS " + label);
}
function client() {
  let cookie = "";
  return async (path, options = {}) => {
    const response = await fetch(base + path, {
      ...options,
      headers: { ...(cookie ? { Cookie: cookie } : {}), ...options.headers },
    });
    const values = response.headers.getSetCookie();
    if (values.length) cookie = values.at(-1).split(";")[0];
    return response;
  };
}
const a = client(),
  b = client();
const body = (value) => ({
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(value),
});
let response = await a("/api/catalog");
const inventory = await response.json();
check(response.ok && inventory.catalog.items.length === 118, "load catalogue");
const text =
  "Бетономешалка электрическая 160 л 230 В стандарт;2;шт\nГенератор бензиновый 5 кВт 230 В 1 фаза;1;шт\nГенератор бензиновый 6 кВт 230 В 1 фаза;1;шт";
response = await a(
  "/api/quotes",
  body({ name: "Smoke " + randomUUID(), text }),
);
const created = await response.json();
check(
  response.status === 201 && created.totals.unresolved === 2,
  "create proposal with unresolved items",
);
const id = created.quote.id,
  ambiguous = created.quote.lines.find((line) => line.status === "ambiguous");
response = await a("/api/quotes/" + id, {
  ...body({ lineId: ambiguous.id, productId: ambiguous.candidateIds[0] }),
  method: "PATCH",
});
check(
  response.ok && (await response.json()).totals.unresolved === 1,
  "confirm candidate",
);
response = await a("/api/quotes/" + id, {
  ...body({
    discountBps: 1000,
    vatBps: 2000,
    deliveryKopecks: 150000,
    leadTimeDays: 12,
    validityDays: 21,
  }),
  method: "PATCH",
});
const terms = await response.json();
check(
  response.ok &&
    terms.quote.leadTimeDays === 12 &&
    terms.quote.validityDays === 21 &&
    terms.totals.delivery === 150000 &&
    terms.totals.total ===
      terms.totals.net + terms.totals.delivery + terms.totals.vat,
  "save commercial terms and delivery calculation",
);
response = await a("/api/quotes/" + id, {
  ...body({ validityDays: 0 }),
  method: "PATCH",
});
check(response.status === 400, "reject invalid commercial terms");
response = await b("/api/quotes/" + id);
check(response.status === 404, "isolate another workspace");
response = await a("/api/quotes", {
  ...body({ name: "Blocked", text }),
  headers: {
    "Content-Type": "application/json",
    Origin: "https://different.invalid",
  },
});
check(response.status === 403, "reject cross-origin writes");
response = await a("/api/quotes/" + id + "/export?format=docx");
const docx = new Uint8Array(await response.arrayBuffer());
check(response.ok && docx[0] === 80 && docx[1] === 75, "export DOCX");
response = await a("/api/quotes/" + id + "/export?format=csv");
check(
  response.ok && (await response.text()).includes("Не оценено: 1"),
  "export CSV with unresolved warning",
);
const form = new FormData();
form.append(
  "file",
  new Blob(["Бетономешалка электрическая 160 л 230 В стандарт;2;шт"], {
    type: "text/plain",
  }),
  "estimate.txt",
);
response = await a("/api/import", { method: "POST", body: form });
check(
  response.ok && (await response.json()).rows[0].quantityMilli === 2000,
  "import text file",
);
response = await a("/api/chat", body({ question: "Итог сметы", quoteId: id }));
check(
  response.ok && (await response.json()).sources.includes(id),
  "answer using selected proposal",
);
const key = randomUUID(),
  rows = Array.from({ length: 61 }, () => ({
    name: "Бетономешалка электрическая 160 л 230 В стандарт",
    quantityMilli: 1000,
    unit: "pcs",
  }));
response = await a("/api/jobs", body({ key, name: "Smoke background", rows }));
const queued = await response.json();
check(response.status === 202, "enqueue background job");
response = await a("/api/jobs", body({ key, name: "Smoke background", rows }));
check(
  (await response.json()).job.id === queued.job.id,
  "reuse idempotency key",
);
let job;
for (let i = 0; i < 30; i++) {
  await new Promise((resolve) => setTimeout(resolve, 500));
  response = await a("/api/jobs/" + queued.job.id);
  job = (await response.json()).job;
  if (job.status === "done") break;
}
check(
  job?.status === "done" && job.processed === 61,
  "complete background batches",
);
const account = client(),
  email = "smoke-" + randomUUID() + "@example.invalid",
  password = "local smoke testing password";
response = await account(
  "/api/session",
  body({ action: "register", email, password }),
);
check(response.ok, "register fresh session");
response = await account(
  "/api/quotes",
  body({ name: "Account snapshot", text }),
);
const own = await response.json();
check(response.ok, "save account proposal");
await account("/api/session", body({ action: "logout" }));
response = await account(
  "/api/session",
  body({ action: "login", email, password }),
);
check(response.ok, "sign in");
response = await account("/api/quotes/" + own.quote.id);
check(response.ok, "retain account workspace across login");
response = await a("/api/health");
check(
  response.ok && (await response.json()).worker === "online",
  "check storage and worker heartbeat",
);
console.log(JSON.stringify({ passed, base }));
