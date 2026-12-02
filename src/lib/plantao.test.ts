import { describe, expect, it } from "vitest";
import { classificarTriagem, distanciaKm, minutosChegada } from "./plantao";

describe("triagem de risco", () => {
  it("faísca, cheiro de queimado ou choque é emergência", () => {
    expect(classificarTriagem({ faisca: true })).toBe("EMERGENCIA");
    expect(classificarTriagem({ cheiroQueimado: true, semLuzRua: true })).toBe("EMERGENCIA");
    expect(classificarTriagem({ choque: true })).toBe("EMERGENCIA");
  });
  it("rua toda sem luz é caso da concessionária", () => {
    expect(classificarTriagem({ semLuzRua: true })).toBe("CEMIG");
  });
  it("disjuntor desarmando ou sem luz só no imóvel é urgente; resto agenda", () => {
    expect(classificarTriagem({ disjuntorDesarmando: true })).toBe("URGENTE");
    expect(classificarTriagem({ semLuzImovel: true })).toBe("URGENTE");
    expect(classificarTriagem({})).toBe("AGENDAR");
  });
});

describe("medidas", () => {
  it("distância aproximada entre dois pontos de BH", () => {
    const d = distanciaKm({ lat: -19.9386, lng: -43.9349 }, { lat: -19.9227, lng: -43.9451 });
    expect(d).toBeGreaterThan(1.5);
    expect(d).toBeLessThan(2.5);
  });
  it("minutos até a chegada", () => {
    expect(minutosChegada(new Date("2026-01-01T10:00:00Z"), new Date("2026-01-01T10:26:30Z"))).toBe(26.5);
  });
});
