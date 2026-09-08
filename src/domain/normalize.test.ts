import { describe, it, expect } from "vitest";
import { normalize } from "./normalize.ts";
describe("equipment specifications", () => {
  it("converts decimal commas, watts, cubic metres and MPa", () => {
    expect(
      normalize("Компрессор электрический 0,35 м3/мин 0,8 МПа 230 В"),
    ).toMatchObject({
      kind: "air_compressor",
      flowLpm: 350,
      pressureBar: 8,
      voltageV: 230,
      powerSource: "electric",
    });
    expect(normalize("Пылесос электрический 1500 W 30 л 230 В").powerKw).toBe(
      1.5,
    );
  });
  it("separates load from mass and head from lifting height", () => {
    expect(
      normalize("Подъемник масса 40 кг грузоподъемность 500 кг высота 20 м"),
    ).toMatchObject({ massKg: 40, loadKg: 500, heightM: 20 });
    expect(
      normalize("Мотопомпа 600 л/мин напор 30 м патрубок 80 мм"),
    ).toMatchObject({ flowLpm: 600, headM: 30, hoseMm: 80 });
  });
  it("flags alternatives, maximum claims and negative inputs", () => {
    for (const name of [
      "Генератор 230 В 400 В",
      "Генератор макс. 5 кВт",
      "Генератор бензиновый дизельный",
      "Пушка -3 кВт",
      "Генератор 3–5 кВт",
    ])
      expect(normalize(name).uncertain).toBe(true);
  });
  it("does not mistake an electric starter for an electric motor", () =>
    expect(
      normalize("Генератор бензиновый электростартер 5 кВт").powerSource,
    ).toBe("petrol"));
  it("reads English specifications and configurations", () =>
    expect(
      normalize("Plate compactor petrol mass 90 kg 15 kN forward wheel-kit"),
    ).toMatchObject({
      kind: "plate_compactor",
      massKg: 90,
      forceKn: 15,
      travel: "forward",
      configuration: "wheel-kit",
    }));
});
