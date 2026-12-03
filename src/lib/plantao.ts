export type RespostasTriagem = Partial<{
  faisca: boolean;
  cheiroQueimado: boolean;
  choque: boolean;
  fioExposto: boolean;
  semLuzRua: boolean;
  semLuzImovel: boolean;
  disjuntorDesarmando: boolean;
}>;

export const PERGUNTAS_TRIAGEM: { chave: keyof RespostasTriagem; texto: string }[] = [
  { chave: "faisca", texto: "Há faísca, fumaça ou fogo?" },
  { chave: "cheiroQueimado", texto: "Cheiro de queimado?" },
  { chave: "choque", texto: "Alguém sofreu choque ou há parte energizada exposta?" },
  { chave: "fioExposto", texto: "Fio partido ou exposto?" },
  { chave: "semLuzRua", texto: "A rua ou os vizinhos também estão sem luz?" },
  { chave: "semLuzImovel", texto: "A falta de energia ocorre apenas no imóvel?" },
  { chave: "disjuntorDesarmando", texto: "Disjuntor desarmando?" },
];

/**
 * Classificação de risco do chamado. Risco à vida vem primeiro; falta de luz na rua é da concessionária.
 * Regra inicial: a empresa pode ajustar o atendimento conforme a política dela.
 */
export function classificarTriagem(r: RespostasTriagem): "EMERGENCIA" | "URGENTE" | "AGENDAR" | "CEMIG" {
  if (r.faisca || r.cheiroQueimado || r.choque || r.fioExposto) return "EMERGENCIA";
  if (r.semLuzRua) return "CEMIG";
  if (r.disjuntorDesarmando || r.semLuzImovel) return "URGENTE";
  return "AGENDAR";
}

/** Distância em linha reta (haversine), em km. */
export function distanciaKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const R = 6371;
  const rad = (g: number) => (g * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export function minutosChegada(aberto: Date, chegada: Date): number {
  return (chegada.getTime() - aberto.getTime()) / 60_000;
}

export const ROTULO_URGENCIA = { EMERGENCIA: "Emergência", URGENTE: "Urgente", AGENDAR: "Pode agendar", CEMIG: "Caso da concessionária" } as const;
export const ROTULO_STATUS_CHAMADO = {
  ABERTO: "Aguardando técnico",
  DESPACHADO: "Despachado",
  A_CAMINHO: "A caminho",
  NO_LOCAL: "No local",
  RESOLVIDO: "Resolvido",
  CANCELADO: "Cancelado",
} as const;

export const TOM_URGENCIA = { EMERGENCIA: "perigo", URGENTE: "destaque", AGENDAR: "neutro", CEMIG: "secundaria" } as const;
