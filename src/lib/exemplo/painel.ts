/** DADOS DE EXEMPLO. Não representam a GreenSol. Substituídos pelos dados reais na Fase 9. */
export const PAINEL_EXEMPLO = {
  periodo: "Dezembro de 2026",
  resumo: {
    faturamento: 214000,
    margemGeral: 0.22,
    plantaoChegadaMin: 26,
    plantaoDentroDoPrazo: 0.84,
    primeiraVisita: 0.88,
    retrabalho: 0.04,
    custoEscondido: 6650,
  },
  linhas: [
    { linha: "Energia solar", faturamento: 92000, margem: 0.19, volume: "4 obras", conversao: 0.22 },
    { linha: "Plantão 24h", faturamento: 31000, margem: 0.38, volume: "112 chamados", conversao: null },
    { linha: "Residencial e comercial", faturamento: 38000, margem: 0.29, volume: "64 OS", conversao: 0.41 },
    { linha: "Padrão CEMIG e projetos", faturamento: 29000, margem: 0.25, volume: "9 processos", conversao: 0.35 },
    { linha: "Laudos e carregadores", faturamento: 24000, margem: 0.42, volume: "11 laudos · 6 carregadores", conversao: 0.48 },
  ],
  equipe: [
    { rotulo: "Horas extras", valor: "46 h · R$ 2.170", detalhe: "Metade na equipe do Marcos", tom: "destaque" },
    { rotulo: "Veículo mais caro", valor: "R$ 1,42 por km", detalhe: "Fiorino · média da frota R$ 0,88", tom: "destaque" },
    { rotulo: "Produtividade da equipe", valor: "71%", detalhe: "do tempo pago em serviço", tom: "primaria" },
    { rotulo: "Segurança da equipe", valor: "9 de 11 em dia", detalhe: "2 NR-35 vencem este mês", tom: "secundaria" },
  ],
  decidaHoje: [
    { destaque: "14 laudos de clientes", texto: "vencem em 60 dias · R$ 18 mil em renovação", href: "/laudos" },
    { destaque: "Padrão reprovado", texto: "na CEMIG · Rua Itapecerica · corrigir até sexta", href: "/orgaos" },
    { destaque: "7 orçamentos", texto: "sem retorno há mais de 3 dias", href: "/comercial" },
    { destaque: "Veículo do plantão", texto: "sem disjuntor 40 A no estoque", href: "/estoque" },
    { destaque: "Câmera termográfica", texto: "com calibração vencendo", href: "/ferramentas" },
  ],
} as const;
