import { z } from "zod";
import { decimalUnits } from "./money.ts";
export const RowSchema = z.object({
  name: z.string().trim().min(1).max(400),
  quantityMilli: z.number().int().positive().max(10_000_000).multipleOf(1000),
  unit: z.enum(["pcs", "set"]),
});
export type EstimateRow = z.infer<typeof RowSchema>;
export const RowsSchema = z.array(RowSchema).min(1).max(1000);
export function unitOf(raw: string): "pcs" | "set" {
  const s = raw.toLowerCase().trim().replace(/[.\s]/g, "");
  if (["компл", "комплект", "set", "kit"].includes(s)) return "set";
  if (["шт", "pcs", "pc", "штука", "штук"].includes(s)) return "pcs";
  throw new Error("Неизвестная единица измерения: " + raw);
}
export function parseText(text: string): EstimateRow[] {
  if (text.length > 1_000_000) throw new Error("Смета слишком большая");
  const lines = text
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (lines.length > 1001) throw new Error("Максимум 1000 позиций");
  const rows: EstimateRow[] = [];
  for (const [index, line] of lines.entries()) {
    if (/^(?:наименование|name)[;\t]/i.test(line)) continue;
    const columns = line.split(/[;\t]/).map((s) => s.trim());
    if (columns.length >= 3) {
      rows.push(
        RowSchema.parse({
          name: columns[0],
          quantityMilli: decimalUnits(columns[1], 3),
          unit: unitOf(columns[2]),
        }),
      );
      continue;
    }
    const match = line.match(
      /^(.*?)\s*(?:[—–;]|,\s*)?\s+(\d+(?:[.,]\d+)?)\s*(компл\.?|комплект|шт\.?|pcs|set)\s*$/i,
    );
    if (!match)
      throw new Error(
        "Строка " +
          (index + 1) +
          ": укажите наименование, количество и единицу через ;",
      );
    rows.push(
      RowSchema.parse({
        name: match[1].trim(),
        quantityMilli: decimalUnits(match[2], 3),
        unit: unitOf(match[3]),
      }),
    );
  }
  return RowsSchema.parse(rows);
}
