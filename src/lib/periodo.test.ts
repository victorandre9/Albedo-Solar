import { describe, expect, it } from "vitest";
import { lerPeriodo } from "./periodo";

const agora = new Date("2026-12-03T15:00:00-03:00");

describe("lerPeriodo", () => {
  it("este mês no horário de Brasília", () => {
    const p = lerPeriodo({}, agora);
    expect(p.de.toISOString()).toBe("2026-12-01T03:00:00.000Z");
    expect(p.ate.toISOString()).toBe("2027-01-01T03:00:00.000Z");
    expect(p.rotulo).toBe("Dezembro de 2026");
  });
  it("mês passado e virada de ano", () => {
    expect(lerPeriodo({ p: "anterior" }, agora).deIso).toBe("2026-11-01");
    expect(lerPeriodo({ p: "anterior" }, new Date("2027-01-10T12:00:00-03:00")).deIso).toBe("2026-12-01");
  });
  it("datas livres com fim inclusivo; inválidas caem no mês", () => {
    const p = lerPeriodo({ de: "2026-11-10", ate: "2026-11-20" }, agora);
    expect(p.ate.toISOString()).toBe("2026-11-21T03:00:00.000Z");
    expect(lerPeriodo({ de: "x", ate: "2026-11-20" }, agora).chave).toBe("mes");
    expect(lerPeriodo({ de: "2026-11-20", ate: "2026-11-10" }, agora).chave).toBe("mes");
    expect(lerPeriodo({ de: "2026-02-31", ate: "2026-03-10" }, agora).chave).toBe("mes");
  });
  it("últimos 30 dias inclui hoje", () => {
    const p = lerPeriodo({ p: "30d" }, agora);
    expect(p.deIso).toBe("2026-11-04");
    expect(p.ateIso).toBe("2026-12-03");
  });
});
