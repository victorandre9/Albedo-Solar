import type { Fluxo, TipoLinha, UnidadePrazo } from "@/generated/prisma/enums";

/** Linhas de serviço padrão. Cada empresa ativa só as que faz e edita as etapas. */
export const LINHAS_PADRAO: { tipo: TipoLinha; nome: string; fluxos: Fluxo[]; etapas: string[] }[] = [
  { tipo: "PLANTAO_24H", nome: "Plantão 24h", fluxos: ["CHAMADO"], etapas: ["Aberto", "Despachado", "A caminho", "No local", "Resolvido"] },
  { tipo: "RESIDENCIAL", nome: "Residencial", fluxos: ["SERVICO_CURTO"], etapas: ["Orçamento", "Agendado", "Em execução", "Concluído"] },
  { tipo: "COMERCIAL", nome: "Comercial", fluxos: ["SERVICO_CURTO", "CONTRATO_RECORRENTE"], etapas: ["Orçamento", "Agendado", "Em execução", "Concluído"] },
  {
    tipo: "ENERGIA_SOLAR",
    nome: "Energia solar",
    fluxos: ["PROJETO"],
    etapas: ["Lead", "Conta de luz", "Visita técnica", "Proposta", "Financiamento", "Contrato", "Homologação", "Instalação", "Vistoria e medidor", "Pós-venda"],
  },
  { tipo: "CARREGADOR_VEICULAR", nome: "Carregador veicular", fluxos: ["VENDA_PRODUTO", "SERVICO_CURTO"], etapas: ["Orçamento", "Venda", "Instalação", "Concluído"] },
  { tipo: "PROJETO_ELETRICO", nome: "Projetos elétricos com ART", fluxos: ["PROJETO", "DOCUMENTO_TECNICO"], etapas: ["Levantamento", "Projeto", "ART", "Aprovação em órgão", "Execução", "Entrega"] },
  { tipo: "LAUDO_TECNICO", nome: "Laudos técnicos", fluxos: ["DOCUMENTO_TECNICO"], etapas: ["Agendado", "Inspeção em campo", "Elaboração", "ART", "Entregue"] },
  { tipo: "PADRAO_CEMIG", nome: "Padrão CEMIG", fluxos: ["PROJETO"], etapas: ["Orçamento", "Projeto", "Protocolo CEMIG", "Execução", "Vistoria", "Ligação"] },
];

/**
 * Prazos e validades padrão. Valores do levantamento técnico: TODOS a validar
 * pelo engenheiro e pelo técnico de segurança do cliente; editáveis por empresa.
 */
export const PRAZOS_PADRAO: { chave: string; rotulo: string; valor: number; unidade: UnidadePrazo; nota: string }[] = [
  { chave: "laudo.spda.validade", rotulo: "Validade do laudo de SPDA", valor: 12, unidade: "MESES", nota: "Inspeção visual anual; completa 1 a 3 anos (NBR 5419-3). A validar." },
  { chave: "laudo.termografia.validade", rotulo: "Validade da termografia", valor: 12, unidade: "MESES", nota: "Citada como anual; não é norma. A validar." },
  { chave: "laudo.nr10.validade", rotulo: "Revisão do prontuário NR-10", valor: 12, unidade: "MESES", nota: "Atualizar quando a instalação muda. A validar." },
  { chave: "laudo.aterramento.validade", rotulo: "Validade do laudo de aterramento", valor: 12, unidade: "MESES", nota: "A validar." },
  { chave: "laudo.instalacoes.validade", rotulo: "Validade do laudo de instalações", valor: 12, unidade: "MESES", nota: "A validar." },
  { chave: "avcb.validade", rotulo: "Validade do AVCB (MG)", valor: 3, unidade: "ANOS", nota: "3 ou 5 anos conforme ocupação. Confirmar IT vigente." },
  { chave: "treinamento.nr10.validade", rotulo: "Reciclagem NR-10", valor: 2, unidade: "ANOS", nota: "Citado por empresas de treinamento. Validar com técnico de segurança." },
  { chave: "treinamento.nr35.validade", rotulo: "Reciclagem NR-35", valor: 2, unidade: "ANOS", nota: "Validar com técnico de segurança." },
  { chave: "epi.aviso", rotulo: "Avisar EPI vencendo com antecedência de", valor: 30, unidade: "DIAS", nota: "Validade real vem do CA de cada EPI." },
  { chave: "cemig.microgeracao.envio", rotulo: "Envio da solicitação após protocolo (microgeração)", valor: 24, unidade: "HORAS", nota: "Cartilha CEMIG. A validar." },
  { chave: "orgao.cemig.resposta", rotulo: "Resposta esperada da CEMIG", valor: 30, unidade: "DIAS", nota: "Varia por tipo de pedido. A validar." },
  { chave: "orgao.prefeitura.resposta", rotulo: "Resposta esperada da prefeitura", valor: 30, unidade: "DIAS", nota: "A validar." },
  { chave: "orgao.bombeiros.resposta", rotulo: "Resposta esperada dos bombeiros", valor: 30, unidade: "DIAS", nota: "A validar." },
  { chave: "orgao.crea.resposta", rotulo: "Resposta esperada do CREA", valor: 10, unidade: "DIAS", nota: "A validar." },
  { chave: "orgao.outro.resposta", rotulo: "Resposta esperada de outros órgãos", valor: 30, unidade: "DIAS", nota: "A validar." },
  { chave: "orcamento.followup", rotulo: "Lembrar retorno de orçamento após", valor: 3, unidade: "DIAS", nota: "Regra comercial." },
  { chave: "orcamento.validade", rotulo: "Validade padrão do orçamento", valor: 15, unidade: "DIAS", nota: "Regra comercial." },
  { chave: "garantia.servico", rotulo: "Garantia padrão de serviço", valor: 90, unidade: "DIAS", nota: "Regra comercial; ajuste por serviço no catálogo." },
  { chave: "contrato.os.antecedencia", rotulo: "Criar OS do contrato com antecedência de", valor: 7, unidade: "DIAS", nota: "Visita programada aparece na agenda antes." },
  { chave: "proposta.parada", rotulo: "Proposta enviada conta como parada após", valor: 7, unidade: "DIAS", nota: "Painel comercial." },
  { chave: "projeto.parado", rotulo: "Obra parada na mesma etapa após", valor: 15, unidade: "DIAS", nota: "Tela de projetos." },
  { chave: "alerta.vencimento", rotulo: "Avisar vencimentos (veículo, calibração, parecer, treinamento) com antecedência de", valor: 30, unidade: "DIAS", nota: "Frota, ferramentas, órgãos, pessoas." },
  { chave: "retrabalho.janela", rotulo: "Janela para contar retrabalho", valor: 30, unidade: "DIAS", nota: "Indicador da diretoria." },
];
