import type { Spec, Kind } from "./catalog.ts";
const kinds: Array<[RegExp, Kind]> = [
  [/бетономешал|бетоносмесител|concrete mixer/i, "concrete_mixer"],
  [/виброплит|plate compactor/i, "plate_compactor"],
  [/вибротрамб|tamping ram/i, "tamping_ram"],
  [/генератор|generator/i, "generator"],
  [/компрессор|compressor/i, "air_compressor"],
  [/теплов.*пушк|пушк.*теплов|heat gun|space heater/i, "heat_gun"],
  [/пылесос|vacuum/i, "industrial_vacuum"],
  [/свароч|welding/i, "welding_inverter"],
  [/швонарез|concrete saw/i, "concrete_saw"],
  [/растворосмесител|mortar mixer/i, "mortar_mixer"],
  [/подъемник|hoist/i, "construction_hoist"],
  [/мотопомп|water pump/i, "water_pump"],
];
export function normalize(text: string): Spec {
  const s = text
    .normalize("NFKC")
    .toLowerCase()
    .replace(/ё/g, "е")
    .replace(/,/g, ".");
  const spec: Spec = { kind: kinds.find(([re]) => re.test(s))?.[1] };
  const sources = [
    /бензин|petrol|gasoline/.test(s) && "petrol",
    /дизел|diesel/.test(s) && "diesel",
    /электрическ|электропривод|electric\b/.test(s) && "electric",
  ].filter(Boolean) as NonNullable<Spec["powerSource"]>[];
  if (sources.length === 1) spec.powerSource = sources[0];
  if (
    sources.length > 1 ||
    /(?:макс\.?|максим|до\s+\d|не менее|не более|от\s+\d|\bmax\b|\bmin\b)|\d\s*[-–…]\s*\d/.test(
      s,
    )
  )
    spec.uncertain = true;
  function read(key: keyof Spec, re: RegExp, factor = 1) {
    const matches = [...s.matchAll(re)].map((m) => Number(m[1]) * factor);
    if (!matches.length) return;
    if (
      matches.some((v) => v <= 0) ||
      new Set(matches).size !== 1 ||
      (spec[key] !== undefined && spec[key] !== matches[0])
    ) {
      spec.uncertain = true;
      return;
    }
    Object.assign(spec, { [key]: matches[0] });
  }
  read("powerKw", /(-?\d+(?:\.\d+)?)\s*(?:квт|kw)(?![a-zа-я])/gu);
  read("powerKw", /(-?\d+(?:\.\d+)?)\s*(?:вт|w)(?![a-zа-я])/gu, 0.001);
  read("voltageV", /(-?\d+(?:\.\d+)?)\s*(?:в|v)(?![a-zа-я])/gu);
  read("capacityLiters", /(-?\d+(?:\.\d+)?)\s*(?:л|l)(?![a-zа-я/])/gu);
  read("flowLpm", /(-?\d+(?:\.\d+)?)\s*(?:л\s*\/\s*мин|l\s*\/\s*min)/gu);
  read("flowLpm", /(-?\d+(?:\.\d+)?)\s*(?:м3|m3)\s*\/\s*(?:мин|min)/gu, 1000);
  read("pressureBar", /(-?\d+(?:\.\d+)?)\s*(?:бар|bar)(?![a-zа-я])/gu);
  read("pressureBar", /(-?\d+(?:\.\d+)?)\s*(?:мпа|mpa)(?![a-zа-я])/gu, 10);
  read("forceKn", /(-?\d+(?:\.\d+)?)\s*(?:кн|kn)(?![a-zа-я])/gu);
  read("currentAmps", /(-?\d+(?:\.\d+)?)\s*(?:а|a)(?![a-zа-я])/gu);
  read("discMm", /(?:диск|disc)\s*(-?\d+(?:\.\d+)?)\s*(?:мм|mm)/gu);
  read("cutDepthMm", /(?:глубина|depth)\s*(-?\d+(?:\.\d+)?)\s*(?:мм|mm)/gu);
  read(
    "loadKg",
    /(?:грузоподъемность|нагрузка|load)\s*(-?\d+(?:\.\d+)?)\s*(?:кг|kg)/gu,
  );
  read("massKg", /(?:масса|вес|mass|weight)\s*(-?\d+(?:\.\d+)?)\s*(?:кг|kg)/gu);
  read(
    "heightM",
    /(?:высота|height)\s*(-?\d+(?:\.\d+)?)\s*(?:м|m)(?![a-zа-я])/gu,
  );
  read("headM", /(?:напор|head)\s*(-?\d+(?:\.\d+)?)\s*(?:м|m)(?![a-zа-я])/gu);
  read("hoseMm", /(?:патрубок|hose)\s*(-?\d+(?:\.\d+)?)\s*(?:мм|mm)/gu);
  const phases = [...s.matchAll(/([13])\s*(?:фаз|phase)/gu)].map((m) =>
    Number(m[1]),
  );
  if (new Set(phases).size > 1) spec.uncertain = true;
  else if (phases.length) spec.phases = phases[0] as 1 | 3;
  const forward = /прямоход|forward|нереверсив/.test(s);
  const reversible = /реверсив|reversible/.test(
    s.replace(/нереверсив\S*/g, ""),
  );
  if (forward && reversible) spec.uncertain = true;
  else if (forward || reversible)
    spec.travel = forward ? "forward" : "reversible";
  const kits = [
    /стандарт|standard/.test(s) && "standard",
    /колесн|wheel.kit/.test(s) && "wheel-kit",
    /комплект.*шланг|hose.kit/.test(s) && "hose-kit",
  ].filter(Boolean) as NonNullable<Spec["configuration"]>[];
  if (kits.length > 1) spec.uncertain = true;
  else if (kits.length) spec.configuration = kits[0];
  return spec;
}
