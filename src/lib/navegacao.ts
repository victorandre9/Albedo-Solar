export type Fase = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;

export type ItemMenu = {
  slug: string;
  rotulo: string;
  href: string;
  icone: NomeIcone;
  /** Fase em que o módulo é construído. 0 = já existe no protótipo. */
  fase: Fase;
  descricao: string;
};

export type NomeIcone =
  | "painel" | "plantao" | "comercial" | "os" | "projetos" | "orgaos" | "laudos" | "contratos"
  | "clientes" | "estoque" | "frota" | "ferramentas" | "pessoas" | "patrimonio" | "financeiro"
  | "configuracoes" | "hoje" | "chamado" | "ponto" | "veiculo" | "mais" | "novo" | "propostas"
  | "comissao" | "inicio" | "indicadores";

function item(slug: string, rotulo: string, icone: NomeIcone, fase: Fase, descricao: string, href = `/${slug}`): ItemMenu {
  return { slug, rotulo, href, icone, fase, descricao };
}

export const MENU_COMPUTADOR: { grupo?: string; itens: ItemMenu[] }[] = [
  {
    itens: [
      item("painel", "Painel", "painel", 0, "Indicadores financeiros e decisões prioritárias do dia."),
      item("atendimento", "Atendimento 24h", "plantao", 4, "Novo chamado, fila com cronômetro de 30 min, despacho e escala de plantão."),
      item("comercial", "Comercial", "comercial", 0, "Leads, orçamentos, carteiras, metas e comissão."),
      item("ordens-de-servico", "Ordens de serviço", "os", 5, "Agenda da equipe, OS com fotos, materiais, assinatura e garantia."),
      item("projetos", "Projetos e obras", "projetos", 7, "Solar, projeto elétrico, padrão e carregador em etapas."),
      item("orgaos", "Concessionária e órgãos", "orgaos", 7, "Processos na CEMIG, prefeitura e bombeiros com prazos."),
      item("laudos", "Laudos e ART", "laudos", 8, "Laudo em campo, PDF com a marca, carteira de vencimentos e ART."),
      item("contratos", "Contratos", "contratos", 9, "Manutenção recorrente de lojas e condomínios."),
      item("clientes", "Clientes e imóveis", "clientes", 2, "Histórico por cliente e por endereço."),
    ],
  },
  {
    grupo: "Operação de campo",
    itens: [
      item("estoque", "Estoque e produtos", "estoque", 2, "Catálogo de serviços e produtos, com saldos no almoxarifado e nos veículos."),
      item("frota", "Frota", "frota", 6, "Checklist de saída, km, abastecimento e custo por km."),
      item("ferramentas", "Ferramentas", "ferramentas", 6, "Ferramentas e instrumentos com QR e calibração."),
      item("pessoas", "Pessoas (ponto, EPI, NR)", "pessoas", 6, "Ponto gerencial, horas extras, EPI e treinamentos NR-10/NR-35."),
      item("patrimonio", "Patrimônio", "patrimonio", 6, "Bens da empresa com QR e baixa."),
    ],
  },
  {
    grupo: "Gestão",
    itens: [
      item("financeiro", "Financeiro gerencial", "financeiro", 9, "Valores, custos e margem. Sem parte fiscal; exporta para o sistema do cliente."),
      item("configuracoes", "Configurações", "configuracoes", 1, "Marca, usuários, perfis, linhas de serviço, prazos e validades."),
    ],
  },
];

/** Última fase entregue. Módulos de fases seguintes mostram "previsto". */
export const FASE_ATUAL: Fase = 9;

const TODOS = MENU_COMPUTADOR.flatMap((g) => g.itens);

export const MODULOS_FUTUROS = TODOS.filter((i) => i.fase > FASE_ATUAL);

export function moduloPorSlug(slug: string): ItemMenu | undefined {
  return TODOS.find((i) => i.slug === slug);
}

export const ABAS_TECNICO: ItemMenu[] = [
  item("hoje", "Hoje", "hoje", 0, "Atividades do dia.", "/tecnico"),
  item("chamado", "Chamado", "chamado", 4, "Chamado em andamento: aceite, deslocamento, chegada, resolução e assinatura.", "/tecnico/chamado"),
  item("ponto", "Ponto", "ponto", 6, "Entrada, saída e intervalo (controle gerencial).", "/tecnico/ponto"),
  item("veiculo", "Veículo", "veiculo", 6, "Checklist de saída, km, abastecimento e estoque do veículo.", "/tecnico/veiculo"),
  item("mais", "Mais", "mais", 6, "Kit e estoque do veículo, laudo, treinamentos e EPI.", "/tecnico/mais"),
];

export const ABAS_VENDEDOR_EXTERNO: ItemMenu[] = [
  item("hoje", "Hoje", "hoje", 0, "Visitas do dia com rota e check-in.", "/vendedor"),
  item("clientes", "Clientes", "clientes", 3, "Sua carteira de clientes.", "/vendedor/clientes"),
  item("novo", "Novo negócio", "novo", 3, "Cadastro de novo cliente e agendamento de visita.", "/vendedor/novo"),
  item("propostas", "Propostas", "propostas", 3, "Orçamentos e propostas no celular.", "/vendedor/propostas"),
  item("comissao", "Metas", "comissao", 3, "Metas do mês, ritmo e extrato de comissão.", "/vendedor/comissao"),
];
