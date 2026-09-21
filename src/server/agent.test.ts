import { expect, it } from "vitest";
import { CatalogSchema } from "../domain/catalog.ts";
import data from "../../data/catalog.json";
import { answerQuestion } from "./agent.ts";
it("uses read-only tools without LLM credentials and returns source identifiers", async () => {
  const key = process.env.LLM_API_KEY;
  delete process.env.LLM_API_KEY;
  try {
    const result = await answerQuestion(
      "Бетономешалка электрическая 160 л 230 В стандарт",
      CatalogSchema.parse(data),
    );
    expect(result.mode).toBe("local");
    expect(result.sources).toHaveLength(1);
    expect(result.answer).toContain("BQ-");
    expect(
      (await answerQuestion("Итог сметы", CatalogSchema.parse(data))).answer,
    ).toContain("Сначала выберите");
  } finally {
    if (key) process.env.LLM_API_KEY = key;
  }
});
