import { readFile } from "node:fs/promises";
import { performance } from "node:perf_hooks";
import { CatalogSchema } from "../src/domain/catalog.ts";
import { matchLine } from "../src/domain/match.ts";
const catalog = CatalogSchema.parse(
  JSON.parse(
    await readFile(new URL("../data/catalog.json", import.meta.url), "utf8"),
  ),
);
const cases = JSON.parse(
  await readFile(new URL("../data/evaluation.json", import.meta.url), "utf8"),
) as Array<{ query: string; status: string }>;
let failed = 0;
const start = performance.now();
for (const example of cases) {
  const result = matchLine(example.query, catalog);
  if (result.status !== example.status) {
    failed++;
    console.error(
      JSON.stringify({
        query: example.query,
        expected: example.status,
        actual: result.status,
      }),
    );
  }
}
console.log(
  JSON.stringify({
    dataset: "construction-specifications-v1",
    cases: cases.length,
    passed: cases.length - failed,
    failed,
    elapsedMs: Math.round((performance.now() - start) * 100) / 100,
  }),
);
if (failed) process.exitCode = 1;
