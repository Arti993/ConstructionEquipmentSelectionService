import { z } from "zod";
export const KINDS = [
  "concrete_mixer",
  "plate_compactor",
  "tamping_ram",
  "generator",
  "air_compressor",
  "heat_gun",
  "industrial_vacuum",
  "welding_inverter",
  "concrete_saw",
  "mortar_mixer",
  "construction_hoist",
  "water_pump",
] as const;
export type Kind = (typeof KINDS)[number];
const measure = z.number().positive().max(100_000).optional();
export const SpecSchema = z
  .object({
    kind: z.enum(KINDS).optional(),
    powerSource: z.enum(["petrol", "diesel", "electric"]).optional(),
    powerKw: measure,
    voltageV: measure,
    phases: z.union([z.literal(1), z.literal(3)]).optional(),
    capacityLiters: measure,
    flowLpm: measure,
    pressureBar: measure,
    massKg: measure,
    forceKn: measure,
    discMm: measure,
    cutDepthMm: measure,
    loadKg: measure,
    heightM: measure,
    headM: measure,
    hoseMm: measure,
    currentAmps: measure,
    travel: z.enum(["forward", "reversible"]).optional(),
    configuration: z.enum(["standard", "wheel-kit", "hose-kit"]).optional(),
    uncertain: z.boolean().optional(),
  })
  .strict();
export type Spec = z.infer<typeof SpecSchema>;
export const ProductSchema = z
  .object({
    id: z.string().regex(/^[A-Za-z0-9._-]{1,64}$/),
    name: z.string().min(1).max(400),
    unit: z.enum(["pcs", "set"]),
    priceKopecks: z.number().int().positive().max(1_000_000_000),
    spec: SpecSchema,
  })
  .strict();
export type Product = z.infer<typeof ProductSchema>;
export const CatalogSchema = z
  .array(ProductSchema)
  .min(1)
  .max(5000)
  .superRefine((items, ctx) => {
    if (new Set(items.map((item) => item.id)).size !== items.length)
      ctx.addIssue({
        code: "custom",
        message: "Duplicate product identifiers",
      });
    if (items.some((item) => !item.spec.kind || item.spec.uncertain))
      ctx.addIssue({
        code: "custom",
        message: "Catalogue specifications must be definite",
      });
  });
export const KIND_LABELS: Record<Kind, string> = {
  concrete_mixer: "Бетономешалки",
  plate_compactor: "Виброплиты",
  tamping_ram: "Вибротрамбовки",
  generator: "Генераторы",
  air_compressor: "Компрессоры",
  heat_gun: "Тепловые пушки",
  industrial_vacuum: "Промышленные пылесосы",
  welding_inverter: "Сварочные инверторы",
  concrete_saw: "Швонарезчики",
  mortar_mixer: "Растворосмесители",
  construction_hoist: "Строительные подъёмники",
  water_pump: "Мотопомпы",
};
