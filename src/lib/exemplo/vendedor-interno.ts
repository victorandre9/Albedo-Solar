/** DADOS DE EXEMPLO. Nomes e clientes fictícios. */
export type Canal = "WhatsApp" | "Telefone" | "Google" | "Indicação" | "Página de bairro";

export const FILA_INTERNO_EXEMPLO = {
  vendedora: "Ana",
  modoCarteira: "Externo é dono, interno apoia",
  resumo: { naFila: 5, primeiraRespostaMin: 4, followUpsHoje: 4, conversaoMes: 0.31 },
  /** Tempo para responder antes de o lead passar ao próximo vendedor (configurável por empresa). */
  prazoRespostaMin: 10,
  leads: [
    { id: "l1", nome: "Juliana M.", canal: "WhatsApp", linha: "Energia solar", bairro: "Buritis", mensagem: "Conta de R$ 680, quero saber quanto economizo.", segundosParaResponder: 7 * 60, carteira: "Carlos (externo)" },
    { id: "l2", nome: "Padaria Estrela", canal: "Telefone", linha: "Comercial", bairro: "Floresta", mensagem: "Quadro esquentando, quer manutenção mensal.", segundosParaResponder: 3 * 60, carteira: "Rafael (externo)" },
    { id: "l3", nome: "Roberto S.", canal: "Google", linha: "Carregador veicular", bairro: "Belvedere", mensagem: "Comprei carro elétrico, preciso de carregador na garagem.", segundosParaResponder: 9 * 60, carteira: "Sem dono: distribuir" },
    { id: "l4", nome: "Condomínio Ipê", canal: "Indicação", linha: "Laudos técnicos", bairro: "Sion", mensagem: "Laudo de SPDA vencendo em janeiro.", segundosParaResponder: 5 * 60, carteira: "Carlos (externo)" },
    { id: "l5", nome: "Marcela T.", canal: "Página de bairro", linha: "Padrão CEMIG", bairro: "Santa Tereza", mensagem: "Padrão reprovado pela CEMIG, o que fazer?", segundosParaResponder: 8 * 60, carteira: "Sem dono: distribuir" },
  ] satisfies { id: string; nome: string; canal: Canal; linha: string; bairro: string; mensagem: string; segundosParaResponder: number; carteira: string }[],
  followUps: [
    { cliente: "Mercado Bom Preço", linha: "Energia solar", valor: 48900, dias: 6, dono: "Carlos" },
    { cliente: "Clínica Vida", linha: "Laudos técnicos", valor: 3200, dias: 4, dono: "Rafael" },
    { cliente: "Residência Souza", linha: "Residencial", valor: 1850, dias: 3, dono: "Carlos" },
    { cliente: "Loja Central Calçados", linha: "Contrato mensal", valor: 890, dias: 3, dono: "Rafael" },
  ],
  carteirasApoiadas: [
    { vendedor: "Carlos", regiao: "Centro-Sul", clientes: 38, negociosAbertos: 9, valorAberto: 126000 },
    { vendedor: "Rafael", regiao: "Pampulha e Norte", clientes: 27, negociosAbertos: 6, valorAberto: 71000 },
  ],
};
