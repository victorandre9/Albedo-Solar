import { describe, expect, it } from "vitest";
import { lerPeriodo, periodoAnterior } from "./periodo";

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

describe("período anterior para comparar", () => {
  const agora = new Date("2026-12-04T12:00:00-03:00");
  it("mês em andamento compara com o mesmo pedaço do mês anterior", () => {
    const a = periodoAnterior(lerPeriodo({ p: "mes" }, agora), agora);
    expect(a.de.toISOString()).toBe("2026-11-01T03:00:00.000Z");
    expect(a.ate.toISOString()).toBe("2026-11-04T15:00:00.000Z");
    expect(a.rotulo).toBe("mesmo período de Novembro");
  });
  it("mês fechado compara com o mês inteiro anterior (meses de tamanhos diferentes)", () => {
    const a = periodoAnterior(lerPeriodo({ p: "anterior" }, agora), agora);
    expect(a.de.toISOString()).toBe("2026-10-01T03:00:00.000Z");
    expect(a.ate.toISOString()).toBe("2026-11-01T03:00:00.000Z");
    expect(a.rotulo).toBe("Outubro");
    const fev = periodoAnterior(lerPeriodo({ p: "anterior" }, new Date("2026-03-10T12:00:00-03:00")), agora);
    expect(fev.de.toISOString()).toBe("2026-01-01T03:00:00.000Z");
    expect(fev.ate.toISOString()).toBe("2026-02-01T03:00:00.000Z");
  });
  it("30 dias e datas livres comparam com o mesmo tamanho logo antes", () => {
    const p = lerPeriodo({ de: "2026-11-11", ate: "2026-11-20" }, agora);
    const a = periodoAnterior(p, agora);
    expect(a.ate.getTime()).toBe(p.de.getTime());
    expect(p.ate.getTime() - p.de.getTime()).toBe(a.ate.getTime() - a.de.getTime());
    expect(a.rotulo).toBe("10 dias anteriores");
    expect(periodoAnterior(lerPeriodo({ p: "30d" }, agora), agora).rotulo).toBe("30 dias anteriores");
  });
});
