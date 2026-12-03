import { describe, expect, it } from "vitest";
import { diasUteisDoMes, lerIndicador, mesesAte, progressoMeta } from "./metas-calculo";

const agora = new Date("2026-12-03T15:00:00-03:00"); // quinta-feira

describe("diasUteisDoMes", () => {
  it("conta segunda a sexta no fuso de Brasília, hoje incluído", () => {
    expect(diasUteisDoMes("2026-12", agora)).toEqual({ total: 23, decorridos: 3, restantes: 21 });
  });
  it("mês passado já encerrado e mês futuro sem dias decorridos", () => {
    expect(diasUteisDoMes("2026-11", agora)).toEqual({ total: 21, decorridos: 21, restantes: 0 });
    expect(diasUteisDoMes("2027-01", agora)).toEqual({ total: 21, decorridos: 0, restantes: 21 });
  });
  it("sábado não conta como dia restante", () => {
    const sabado = new Date("2026-12-05T10:00:00-03:00");
    expect(diasUteisDoMes("2026-12", sabado)).toEqual({ total: 23, decorridos: 4, restantes: 19 });
  });
});

describe("progressoMeta", () => {
  const dias = { total: 20, decorridos: 10, restantes: 11 };
  it("sem meta não calcula situação", () => {
    expect(progressoMeta({ meta: 0, realizado: 5, dias, toleranciaPct: 10 }).situacao).toBe("SEM_META");
  });
  it("no ritmo dentro da tolerância, com projeção e ritmo necessário", () => {
    const p = progressoMeta({ meta: 100, realizado: 48, dias, toleranciaPct: 10 });
    expect(p.situacao).toBe("NO_RITMO");
    expect(p.pct).toBeCloseTo(0.48);
    expect(p.esperado).toBe(50);
    expect(p.projecao).toBe(96);
    expect(p.faltam).toBe(52);
    expect(p.porDia).toBeCloseTo(52 / 11);
  });
  it("abaixo e acima do ritmo", () => {
    expect(progressoMeta({ meta: 100, realizado: 30, dias, toleranciaPct: 10 }).situacao).toBe("ABAIXO");
    expect(progressoMeta({ meta: 100, realizado: 70, dias, toleranciaPct: 10 }).situacao).toBe("ACIMA");
  });
  it("meta batida e mês encerrado sem bater", () => {
    expect(progressoMeta({ meta: 100, realizado: 120, dias, toleranciaPct: 10 }).situacao).toBe("ATINGIDA");
    const fim = progressoMeta({ meta: 100, realizado: 80, dias: { total: 20, decorridos: 20, restantes: 0 }, toleranciaPct: 10 });
    expect(fim.situacao).toBe("NAO_ATINGIDA");
    expect(fim.porDia).toBeNull();
  });
  it("mês que ainda não começou fica no ritmo", () => {
    const p = progressoMeta({ meta: 100, realizado: 0, dias: { total: 20, decorridos: 0, restantes: 20 }, toleranciaPct: 10 });
    expect(p.situacao).toBe("NO_RITMO");
    expect(p.porDia).toBe(5);
  });
});

describe("lerIndicador", () => {
  it("quanto mais, melhor: cor pela faixa do atingido e ritmo pelo esperado", () => {
    const l = lerIndicador({ meta: 100, realizado: 40, sentido: "MAIOR", acumula: true, fracaoMes: 0.5 });
    expect(l.esperado).toBe(50);
    expect(l.pct).toBeCloseTo(0.4);
    expect(l.tom).toBe("destaque");
    expect(l.situacao).toBe("Abaixo do ritmo");
    expect(lerIndicador({ meta: 100, realizado: 120, sentido: "MAIOR", acumula: true, fracaoMes: 0.5 }).tom).toBe("secundaria");
    expect(lerIndicador({ meta: 100, realizado: 90, sentido: "MAIOR", acumula: true, fracaoMes: 1 }).situacao).toBe("Meta não atingida");
  });
  it("teto: compara com o limite proporcional ao mês", () => {
    const dentro = lerIndicador({ meta: 1000, realizado: 450, sentido: "MENOR", acumula: true, fracaoMes: 0.5 });
    expect(dentro.esperado).toBe(500);
    expect(dentro.situacao).toBe("Dentro do teto");
    expect(dentro.tom).toBe("primaria");
    expect(lerIndicador({ meta: 1000, realizado: 300, sentido: "MENOR", acumula: true, fracaoMes: 0.5 }).tom).toBe("secundaria");
    expect(lerIndicador({ meta: 1000, realizado: 560, sentido: "MENOR", acumula: true, fracaoMes: 0.5 }).tom).toBe("destaque");
    const fora = lerIndicador({ meta: 0.05, realizado: 0.08, sentido: "MENOR", acumula: false, fracaoMes: 0.5 });
    expect(fora.situacao).toBe("Acima do teto");
    expect(fora.tom).toBe("perigo");
  });
  it("sem meta ou sem dados fica neutro", () => {
    expect(lerIndicador({ meta: null, realizado: 10, sentido: "MAIOR", acumula: true, fracaoMes: 1 }).situacao).toBe("Sem meta");
    expect(lerIndicador({ meta: 10, realizado: null, sentido: "MAIOR", acumula: false, fracaoMes: 1 }).tom).toBe("neutro");
  });
});

describe("mesesAte", () => {
  it("lista os meses terminando no informado, virando o ano", () => {
    expect(mesesAte("2027-02", 3)).toEqual(["2026-12", "2027-01", "2027-02"]);
  });
});
