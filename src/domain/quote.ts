import { randomUUID } from "node:crypto";
import type { Product } from "./catalog.ts";
import type { EstimateRow } from "./estimate.ts";
import { matchLine, compatible } from "./match.ts";
import { normalize } from "./normalize.ts";
import { lineTotal, totals } from "./money.ts";
export interface QuoteLine extends EstimateRow {
  id: string;
  status: "matched" | "ambiguous" | "not_found" | "needs_review" | "confirmed";
  reason: string;
  candidateIds: string[];
  candidates: Product[];
  product?: Product;
  totalKopecks?: number;
}
export interface Quote {
  processing?: { processed: number; total: number };
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
  catalogVersion: string;
  lines: QuoteLine[];
  discountBps: number;
  vatBps: number;
  deliveryKopecks: number;
  leadTimeDays: number;
  validityDays: number;
  audit: Array<{
    at: string;
    action: string;
    lineId?: string;
    productId?: string;
  }>;
}
export function createQuote(
  name: string,
  rows: EstimateRow[],
  catalog: Product[],
  catalogVersion: string,
): Quote {
  const now = new Date().toISOString();
  return {
    id: randomUUID(),
    name,
    createdAt: now,
    updatedAt: now,
    catalogVersion,
    discountBps: 0,
    vatBps: 0,
    deliveryKopecks: 0,
    leadTimeDays: 7,
    validityDays: 14,
    audit: [{ at: now, action: "created" }],
    lines: rows.map((row) => {
      const match = matchLine(row.name, catalog, row.unit);
      return {
        ...row,
        id: randomUUID(),
        status: match.status,
        reason: match.reason,
        candidateIds: match.candidates.map((item) => item.id),
        candidates: structuredClone(match.candidates),
        product: match.product ? structuredClone(match.product) : undefined,
        totalKopecks: match.product
          ? lineTotal(match.product.priceKopecks, row.quantityMilli)
          : undefined,
      };
    }),
  };
}
export function quoteTotals(quote: Quote) {
  return {
    ...totals(
      quote.lines.map((line) => line.totalKopecks ?? 0),
      quote.discountBps,
      quote.vatBps,
      quote.deliveryKopecks,
    ),
    unresolved: quote.lines.filter((line) => !line.product).length,
  };
}
export function confirmLine(quote: Quote, lineId: string, product: Product) {
  const line = quote.lines.find((line) => line.id === lineId);
  if (!line) throw new Error("Строка не найдена");
  const snapshot = line.candidates.find(
    (candidate) => candidate.id === product.id,
  );
  if (!snapshot) throw new Error("Позиция отсутствует в снимке КП");
  product = snapshot;
  if (
    !line.candidateIds.includes(product.id) ||
    !compatible(normalize(line.name), product.spec) ||
    line.unit !== product.unit
  )
    throw new Error("Позиция несовместима с исходной спецификацией");
  line.product = structuredClone(product);
  line.status = "confirmed";
  line.reason = "Исполнение подтверждено пользователем.";
  line.totalKopecks = lineTotal(product.priceKopecks, line.quantityMilli);
  quote.updatedAt = new Date().toISOString();
  quote.audit.push({
    at: quote.updatedAt,
    action: "confirmed",
    lineId,
    productId: product.id,
  });
}

export function validUntil(quote: Quote): string {
  const day = new Date(quote.createdAt);
  day.setUTCDate(day.getUTCDate() + quote.validityDays);
  return day.toISOString().slice(0, 10);
}
