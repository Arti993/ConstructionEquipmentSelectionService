import { it, expect } from "vitest";
import { totals, decimalUnits, lineTotal } from "./money.ts";
it("discounts equipment before adding delivery and tax", () => {
  expect(totals([10000, 5000], 1000, 2000, 1000)).toEqual({
    subtotal: 15000,
    discount: 1500,
    net: 13500,
    delivery: 1000,
    vat: 2900,
    total: 17400,
  });
  expect(totals([], 0, 0, 500).total).toBe(500);
  expect(lineTotal(101, 1500)).toBe(152);
  expect(decimalUnits("12,34", 2)).toBe(1234);
});
it("rejects unsafe values and negative delivery", () => {
  for (const value of [-1, 0.5, Number.MAX_SAFE_INTEGER + 1])
    expect(() => totals([100], 0, 0, value)).toThrow();
  expect(() => totals([-1, 100])).toThrow();
  expect(() => totals([Number.MAX_SAFE_INTEGER], 0, 10000)).toThrow();
  expect(() => decimalUnits("1.234", 2)).toThrow();
});
