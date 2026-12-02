import type { Tom } from "@/components/ui/primitivos";

export const ORIGEM = {
  WHATSAPP: "WhatsApp",
  TELEFONE: "Telefone",
  GOOGLE: "Google",
  PAGINA_BAIRRO: "Página de bairro",
  INDICACAO: "Indicação",
  INSTAGRAM: "Instagram",
  SITE: "Site",
  OUTRO: "Outro",
} as const;

export const TIPO_IMOVEL = {
  RESIDENCIA: "Residência",
  COMERCIO: "Comércio",
  CONDOMINIO: "Condomínio",
  INDUSTRIA: "Indústria",
  RURAL: "Rural",
  OUTRO: "Outro",
} as const;

export const LIGACAO = { MONOFASICA: "Monofásica", BIFASICA: "Bifásica", TRIFASICA: "Trifásica" } as const;

export const opcoes = (mapa: Record<string, string>) => Object.entries(mapa).map(([valor, rotulo]) => ({ valor, rotulo }));

export const STATUS_ORC: Record<string, [string, Tom]> = {
  RASCUNHO: ["Rascunho", "neutro"],
  ENVIADO: ["Enviado", "secundaria"],
  APROVADO: ["Aprovado", "primaria"],
  RECUSADO: ["Recusado", "perigo"],
  CANCELADO: ["Cancelado", "neutro"],
};
