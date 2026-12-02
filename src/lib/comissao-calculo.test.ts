import { describe, expect, it } from "vitest";
import { dividirComissao, participacoes } from "./comissao-calculo";

describe("cálculo de comissão", () => {
  it("divide pelos marcos e acerta o arredondamento na última parcela", () => {
    expect(dividirComissao(1000, { CONTRATO: 30, PAGAMENTO: 40, CONCLUSAO: 30 })).toEqual({ CONTRATO: 300, PAGAMENTO: 400, CONCLUSAO: 300 });
    const p = dividirComissao(1001, { CONTRATO: 33, PAGAMENTO: 33, CONCLUSAO: 34 });
    expect(p.CONTRATO + p.PAGAMENTO + p.CONCLUSAO).toBe(1001);
    expect(dividirComissao(500, { CONTRATO: 100, PAGAMENTO: 0, CONCLUSAO: 0 })).toEqual({ CONTRATO: 500, PAGAMENTO: 0, CONCLUSAO: 0 });
  });

  it("participações: dono leva tudo, exceto no compartilhado com apoios", () => {
    expect(participacoes({ modo: "EXTERNO_DONO_INTERNO_APOIA", donoId: "d", vendedorId: "v", apoios: [{ usuarioId: "a", percentual: 40 }] })).toEqual([{ usuarioId: "d", parte: 100 }]);
    expect(participacoes({ modo: "COMPARTILHADA", donoId: "d", vendedorId: "v", apoios: [{ usuarioId: "a", percentual: 40 }] })).toEqual([{ usuarioId: "d", parte: 60 }, { usuarioId: "a", parte: 40 }]);
    expect(participacoes({ modo: "SEPARADAS", donoId: null, vendedorId: "v", apoios: [] })).toEqual([{ usuarioId: "v", parte: 100 }]);
  });
});
