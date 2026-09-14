import { it, expect } from "vitest";
import data from "../../data/catalog.json";
import { CatalogSchema } from "./catalog.ts";
import { createQuote, confirmLine, quoteTotals, validUntil } from "./quote.ts";
const products = CatalogSchema.parse(data);
it("uses the proposal snapshot when confirming a configuration", () => {
  const q = createQuote(
    "Объект",
    [
      {
        name: "Генератор бензиновый 5 кВт 230 В 1 фаза",
        quantityMilli: 2000,
        unit: "pcs",
      },
    ],
    products,
    "v1",
  );
  const candidate = q.lines[0].candidates[0];
  confirmLine(q, q.lines[0].id, { ...candidate, priceKopecks: 1 });
  expect(q.lines[0].totalKopecks).toBe(candidate.priceKopecks * 2);
  expect(() => confirmLine(q, q.lines[0].id, products[0])).toThrow();
  q.discountBps = 1000;
  q.vatBps = 2000;
  q.deliveryKopecks = 150000;
  const sums = quoteTotals(q);
  expect(sums.total).toBe(sums.net + sums.delivery + sums.vat);
  expect(sums.unresolved).toBe(0);
});
it("derives validity across month boundaries", () => {
  const q = createQuote("Объект", [], products, "v1");
  q.createdAt = "2026-09-28T10:00:00Z";
  q.validityDays = 14;
  expect(validUntil(q)).toBe("2026-10-12");
});
