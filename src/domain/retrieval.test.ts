import { it, expect } from "vitest";
import data from "../../data/catalog.json";
import { CatalogSchema } from "./catalog.ts";
import { searchCatalog } from "./retrieval.ts";
it("keeps exact SKU lookup consistent with specification matching", () => {
  const catalog = CatalogSchema.parse(data);
  expect(searchCatalog("BQ-0001", catalog).map((hit) => hit.item.id)).toEqual([
    "BQ-0001",
  ]);
  expect(searchCatalog("BQ-0001 400 В", catalog)).toHaveLength(0);
  expect(searchCatalog("BQ-9999", catalog)).toHaveLength(0);
});
it("filters search before ranking and excludes another voltage", () => {
  const found = searchCatalog(
    "Генератор бензиновый 5 кВт 400 В",
    CatalogSchema.parse(data),
  );
  expect(found.length).toBeGreaterThan(0);
  for (const hit of found)
    expect(hit.item.spec).toMatchObject({
      kind: "generator",
      powerSource: "petrol",
      powerKw: 5,
      voltageV: 400,
    });
  expect(
    searchCatalog("Генератор 3–5 кВт", CatalogSchema.parse(data)),
  ).toHaveLength(0);
});
