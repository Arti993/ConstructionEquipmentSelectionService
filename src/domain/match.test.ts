import { describe, it, expect } from "vitest";
import data from "../../data/catalog.json";
import { CatalogSchema } from "./catalog.ts";
import { matchLine } from "./match.ts";
const catalog = CatalogSchema.parse(data);
describe("construction equipment matching", () => {
  it("round trips every catalog specification", () => {
    for (const p of catalog)
      expect(matchLine(p.name, catalog, p.unit).product?.id, p.name).toBe(p.id);
  });
  it("requires phase and distinguishes configuration", () => {
    expect(matchLine("Генератор бензиновый 5 кВт 230 В", catalog).status).toBe(
      "needs_review",
    );
    expect(
      matchLine("Генератор бензиновый 5 кВт 230 В 1 фаза", catalog).status,
    ).toBe("ambiguous");
  });
  it("never substitutes a higher rating or different supply", () => {
    expect(
      matchLine("Генератор бензиновый 6 кВт 230 В 1 фаза", catalog).status,
    ).toBe("not_found");
    expect(
      matchLine("Бетономешалка электрическая 160 л 220 В", catalog).status,
    ).toBe("not_found");
  });
  it("resolves SKU only when explicit characteristics and units agree", () => {
    expect(matchLine("BQ-0001", catalog, "pcs").product?.id).toBe("BQ-0001");
    expect(matchLine("BQ-0001 400 В", catalog).status).toBe("not_found");
    expect(matchLine("BQ-0001", catalog, "set").status).toBe("not_found");
  });
  it("does not price ranges", () =>
    expect(matchLine("Генератор до 5 кВт", catalog).candidates).toHaveLength(
      0,
    ));
});
