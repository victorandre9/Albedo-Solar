import { describe, expect, it } from "vitest";
import { estadoCronometro, formatarMinutos } from "./cronometro";

describe("estadoCronometro (promessa de 30 min)", () => {
  it("no prazo com folga acima de 10 min", () => {
    expect(estadoCronometro(11 * 60)).toBe("no-prazo");
  });
  it("atenção nos últimos 10 min", () => {
    expect(estadoCronometro(10 * 60)).toBe("atencao");
    expect(estadoCronometro(1)).toBe("atencao");
  });
  it("atrasado quando zera", () => {
    expect(estadoCronometro(0)).toBe("atrasado");
    expect(estadoCronometro(-90)).toBe("atrasado");
  });
  it("aceita limite de atenção configurável", () => {
    expect(estadoCronometro(8 * 60, { atencaoSegundos: 5 * 60 })).toBe("no-prazo");
  });
});

describe("formatarMinutos", () => {
  it("arredonda para cima os minutos restantes", () => {
    expect(formatarMinutos(24 * 60)).toBe("24 min");
    expect(formatarMinutos(23 * 60 + 1)).toBe("24 min");
  });
  it("mostra atraso com sinal", () => {
    expect(formatarMinutos(-3 * 60)).toBe("+3 min");
  });
});
