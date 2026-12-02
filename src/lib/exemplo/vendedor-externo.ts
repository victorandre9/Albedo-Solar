/** DADOS DE EXEMPLO. Nomes e clientes fictícios. */
export type StatusVisita = "feita" | "proxima" | "agendada";

export const HOJE_EXTERNO_EXEMPLO = {
  vendedor: "Carlos",
  data: "Quarta, 2 dez",
  regiao: "Centro-Sul",
  apoio: "Ana (interna)",
  rota: { visitas: 4, km: 38 },
  visitas: [
    { id: "v1", hora: "08:30", cliente: "Mercado Bom Preço", bairro: "Funcionários", objetivo: "Apresentar proposta solar comercial", status: "feita", checkin: "08:34" },
    { id: "v2", hora: "10:30", cliente: "Condomínio Jardins", bairro: "Belvedere", objetivo: "Carregadores para 5 vagas da garagem", status: "proxima" },
    { id: "v3", hora: "14:00", cliente: "Clínica Vida", bairro: "Santo Agostinho", objetivo: "Renovar laudo de SPDA (vence em 45 dias)", status: "agendada" },
    { id: "v4", hora: "16:30", cliente: "Residência Souza", bairro: "Sion", objetivo: "Visita técnica solar: pedir conta de luz", status: "agendada" },
  ] satisfies { id: string; hora: string; cliente: string; bairro: string; objetivo: string; status: StatusVisita; checkin?: string }[],
  comissao: { previstaMes: 3480, parcelasAReceber: 2, meta: 0.64 },
};
