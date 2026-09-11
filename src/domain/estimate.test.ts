import { it, expect } from "vitest";
import { parseText } from "./estimate.ts";
it("reads table and free text quantities without assuming one", () => {
  expect(parseText("Бетономешалка 160 л 230 В;2;шт")[0].quantityMilli).toBe(
    2000,
  );
  expect(parseText("Подъемник 500 кг — 1 компл")[0].unit).toBe("set");
  for (const s of [
    "Генератор 5 кВт",
    "Генератор;1,5;шт",
    "Генератор;2;м",
    "Генератор;0;шт",
  ])
    expect(() => parseText(s)).toThrow();
});
