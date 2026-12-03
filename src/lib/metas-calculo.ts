import { hojeIso } from "./datas";

export type DiasUteis = { total: number; decorridos: number; restantes: number };

/**
 * Dias úteis (segunda a sexta) do mês "AAAA-MM", no fuso de Brasília.
 * decorridos inclui hoje; restantes também inclui hoje se for dia útil (ainda dá para trabalhar).
 */
export function diasUteisDoMes(mes: string, agora = new Date()): DiasUteis {
  const [ano, m] = mes.split("-").map(Number);
  const hoje = hojeIso(agora);
  const ultimo = new Date(Date.UTC(ano, m, 0)).getUTCDate();
  let total = 0;
  let decorridos = 0;
  let hojeUtil = false;
  for (let d = 1; d <= ultimo; d++) {
    const semana = new Date(Date.UTC(ano, m - 1, d)).getUTCDay();
    if (semana === 0 || semana === 6) continue;
    total++;
    const iso = `${mes}-${String(d).padStart(2, "0")}`;
    if (iso <= hoje) decorridos++;
    if (iso === hoje) hojeUtil = true;
  }
  return { total, decorridos, restantes: total - decorridos + (hojeUtil ? 1 : 0) };
}

export type Situacao = "SEM_META" | "ATINGIDA" | "ACIMA" | "NO_RITMO" | "ABAIXO" | "NAO_ATINGIDA";

export type Progresso = {
  meta: number;
  realizado: number;
  /** realizado ÷ meta (null sem meta) */
  pct: number | null;
  /** quanto já deveria ter sido feito até hoje */
  esperado: number;
  /** onde fecha o mês mantendo o ritmo atual */
  projecao: number;
  faltam: number;
  /** quanto fazer por dia útil restante para bater a meta (null se não há dias ou nada falta) */
  porDia: number | null;
  situacao: Situacao;
};

export function progressoMeta({ meta, realizado, dias, toleranciaPct }: { meta: number; realizado: number; dias: DiasUteis; toleranciaPct: number }): Progresso {
  const projecao = dias.decorridos > 0 && dias.total > 0 ? Math.round((realizado / dias.decorridos) * dias.total) : realizado;
  if (!meta || meta <= 0) return { meta: 0, realizado, pct: null, esperado: 0, projecao, faltam: 0, porDia: null, situacao: "SEM_META" };
  const esperado = dias.total > 0 ? Math.round((meta * dias.decorridos) / dias.total) : meta;
  const faltam = Math.max(0, meta - realizado);
  const porDia = faltam > 0 && dias.restantes > 0 ? faltam / dias.restantes : null;
  const tol = Math.max(0, toleranciaPct) / 100;
  let situacao: Situacao;
  if (realizado >= meta) situacao = "ATINGIDA";
  else if (dias.restantes === 0) situacao = "NAO_ATINGIDA";
  else if (esperado === 0) situacao = "NO_RITMO";
  else {
    const razao = realizado / esperado;
    situacao = razao >= 1 + tol ? "ACIMA" : razao >= 1 - tol ? "NO_RITMO" : "ABAIXO";
  }
  return { meta, realizado, pct: realizado / meta, esperado, projecao, faltam, porDia, situacao };
}

/** Mediana (null para lista vazia). */
export function mediana(xs: number[]): number | null {
  if (!xs.length) return null;
  const o = [...xs].sort((a, b) => a - b);
  const m = Math.floor(o.length / 2);
  return o.length % 2 ? o[m] : (o[m - 1] + o[m]) / 2;
}
