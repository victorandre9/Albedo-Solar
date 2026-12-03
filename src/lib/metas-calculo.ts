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

/** Os n meses terminando em "AAAA-MM" (inclusive), do mais antigo ao mais novo. */
export function mesesAte(mes: string, n: number): string[] {
  const [a, m] = mes.split("-").map(Number);
  return Array.from({ length: n }, (_, i) => {
    const d = new Date(Date.UTC(a, m - 1 - (n - 1 - i), 1));
    return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
  });
}

export type Sentido = "MAIOR" | "MENOR";
export type TomLeitura = "secundaria" | "primaria" | "destaque" | "perigo" | "neutro";
export type Leitura = {
  meta: number | null;
  realizado: number | null;
  /** onde deveria estar hoje (meta) ou até onde pode ir hoje (teto) */
  esperado: number | null;
  /** realizado ÷ meta */
  pct: number | null;
  tom: TomLeitura;
  situacao: string;
};

/**
 * Lê um indicador contra a meta.
 * MAIOR (vender, faturar): cor pela faixa do atingido (até 35% vermelho, até 70% amarelo, até 99% verde, 100%+ azul).
 * MENOR (teto de custo e desperdício): compara com o limite proporcional ao mês; bem abaixo é azul, estourado é vermelho.
 * acumula: o valor cresce ao longo do mês (somas); percentuais não acumulam.
 */
export function lerIndicador({ meta, realizado, sentido, acumula, fracaoMes }: { meta: number | null; realizado: number | null; sentido: Sentido; acumula: boolean; fracaoMes: number }): Leitura {
  const f = Math.max(0, Math.min(1, fracaoMes));
  if (meta == null || meta <= 0) return { meta: null, realizado, esperado: null, pct: null, tom: "neutro", situacao: "Sem meta" };
  const esperado = acumula ? Math.round(meta * f * 10_000) / 10_000 : meta;
  if (realizado == null) return { meta, realizado, esperado, pct: null, tom: "neutro", situacao: "Sem dados" };
  const pct = realizado / meta;
  if (sentido === "MAIOR") {
    const tom: TomLeitura = pct >= 1 ? "secundaria" : pct >= 0.7 ? "primaria" : pct >= 0.35 ? "destaque" : "perigo";
    let situacao: string;
    if (pct >= 1) situacao = "Meta batida";
    else if (f >= 1) situacao = "Meta não atingida";
    else if (!esperado || realizado >= esperado) situacao = "No ritmo";
    else situacao = realizado / esperado >= 0.9 ? "Pouco abaixo" : "Abaixo do ritmo";
    return { meta, realizado, esperado, pct, tom, situacao };
  }
  const uso = esperado > 0 ? realizado / esperado : realizado > 0 ? Infinity : 0;
  const tom: TomLeitura = uso <= 0.8 ? "secundaria" : uso <= 1 ? "primaria" : uso <= 1.15 ? "destaque" : "perigo";
  const situacao = uso <= 1 ? "Dentro do teto" : uso <= 1.15 ? "No limite" : "Acima do teto";
  return { meta, realizado, esperado, pct, tom, situacao };
}
