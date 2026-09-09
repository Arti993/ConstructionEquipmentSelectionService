import type { Kind, Product, Spec } from "./catalog.ts";
import { normalize } from "./normalize.ts";
export type Match = {
  status: "matched" | "ambiguous" | "not_found" | "needs_review";
  product?: Product;
  candidates: Product[];
  reason: string;
};
export const REQUIRED: Record<Kind, Array<keyof Spec>> = {
  concrete_mixer: ["powerSource", "voltageV", "capacityLiters"],
  plate_compactor: ["powerSource", "massKg", "forceKn", "travel"],
  tamping_ram: ["powerSource", "massKg", "forceKn"],
  generator: ["powerSource", "powerKw", "voltageV", "phases"],
  air_compressor: ["powerSource", "voltageV", "flowLpm", "pressureBar"],
  heat_gun: ["powerSource", "powerKw", "voltageV"],
  industrial_vacuum: ["powerSource", "voltageV", "powerKw", "capacityLiters"],
  welding_inverter: ["powerSource", "voltageV", "currentAmps"],
  concrete_saw: ["powerSource", "discMm", "cutDepthMm"],
  mortar_mixer: ["powerSource", "voltageV", "capacityLiters"],
  construction_hoist: ["powerSource", "voltageV", "loadKg", "heightM"],
  water_pump: ["powerSource", "flowLpm", "headM"],
};
export function compatible(request: Spec, candidate: Spec): boolean {
  if (request.uncertain) return false;
  return Object.entries(request).every(
    ([key, value]) =>
      value === undefined ||
      key === "uncertain" ||
      candidate[key as keyof Spec] === value,
  );
}
export function matchLine(
  text: string,
  catalog: Product[],
  unit?: "pcs" | "set",
): Match {
  const request = normalize(text);
  const sku = text.match(/\bBQ-\d{4}\b/i)?.[0].toUpperCase();
  if (request.uncertain)
    return {
      status: "needs_review",
      candidates: [],
      reason:
        "Укажите одно точное значение: диапазоны и максимальные показатели требуют уточнения.",
    };
  if (sku) {
    const product = catalog.find(
      (p) =>
        p.id === sku &&
        (!unit || p.unit === unit) &&
        compatible(request, p.spec),
    );
    return product
      ? {
          status: "matched",
          product,
          candidates: [product],
          reason: "Совпал артикул и указанные характеристики.",
        }
      : {
          status: "not_found",
          candidates: [],
          reason:
            "Артикул отсутствует или противоречит характеристикам и единице.",
        };
  }
  if (!request.kind)
    return {
      status: "needs_review",
      candidates: [],
      reason: "Не определен тип строительного оборудования.",
    };
  const candidates = catalog.filter(
    (p) => compatible(request, p.spec) && (!unit || p.unit === unit),
  );
  if (!candidates.length)
    return {
      status: "not_found",
      candidates: [],
      reason:
        "В каталоге нет оборудования с указанными характеристиками и единицей.",
    };
  const missing = REQUIRED[request.kind].filter(
    (key) => request[key] === undefined,
  );
  if (missing.length)
    return {
      status: "needs_review",
      candidates,
      reason:
        "Уточните питание, производительность или основные параметры оборудования.",
    };
  if (candidates.length > 1)
    return {
      status: "ambiguous",
      candidates,
      reason: "Доступны разные комплектации. Подтвердите исполнение.",
    };
  return {
    status: "matched",
    product: candidates[0],
    candidates,
    reason: "Совпали обязательные и указанные характеристики.",
  };
}
