/**
 * Modo demonstração (protótipo para o cliente): a tela de login mostra um botão por tipo de usuário.
 * Ligado por padrão no protótipo. Para desligar (logins reais), defina MODO_DEMONSTRACAO=0 no ambiente.
 * Só entra nas contas de exemplo abaixo, com a senha do seed (que fica no servidor).
 */
export const PERFIS_DEMONSTRACAO = [
  { chave: "dono", rotulo: "Diretoria", descricao: "Painel, financeiro e visão completa da empresa", email: "dono@greensol.exemplo" },
  { chave: "gestor", rotulo: "Gestor comercial", descricao: "Leads, orçamentos, metas e equipe de vendas", email: "gestor@greensol.exemplo" },
  { chave: "interno", rotulo: "Vendedor interno", descricao: "Atende leads e monta orçamentos", email: "ana@greensol.exemplo" },
  { chave: "externo", rotulo: "Vendedor externo", descricao: "Celular: visitas, carteira e comissão", email: "carlos@greensol.exemplo" },
  { chave: "atendente", rotulo: "Atendente", descricao: "Plantão 24h, chamados e agenda de OS", email: "atendimento@greensol.exemplo" },
  { chave: "tecnico", rotulo: "Técnico", descricao: "Celular: OS do dia, ponto, veículo e ferramentas", email: "marcos@greensol.exemplo" },
  { chave: "engenheiro", rotulo: "Engenheiro", descricao: "Obras, órgãos, laudos, ART e equipe", email: "engenharia@greensol.exemplo" },
  { chave: "financeiro", rotulo: "Financeiro", descricao: "Resultado gerencial, contas e planilha", email: "financeiro@greensol.exemplo" },
] as const;

export const modoDemonstracao = () => process.env.MODO_DEMONSTRACAO !== "0";
