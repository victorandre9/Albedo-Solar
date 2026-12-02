export const TIPO_OS = {
  ATENDIMENTO: "Atendimento de plantão",
  INSTALACAO: "Instalação",
  MANUTENCAO: "Manutenção",
  VISITA_TECNICA: "Visita técnica",
  LAUDO: "Laudo",
  RETORNO_GARANTIA: "Retorno / garantia",
} as const;

export const STATUS_OS = {
  AGENDADA: ["Agendada", "secundaria"],
  EM_EXECUCAO: ["Em execução", "destaque"],
  CONCLUIDA: ["Concluída", "primaria"],
  CANCELADA: ["Cancelada", "neutro"],
} as const;
