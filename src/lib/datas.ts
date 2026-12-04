/** Datas no fuso de Brasília (America/Sao_Paulo, sem horário de verão desde 2019). */
export const FUSO = "America/Sao_Paulo";

export function limitesDia(dia: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dia)) throw new Error("Dia no formato AAAA-MM-DD.");
  const ini = new Date(`${dia}T00:00:00-03:00`);
  if (Number.isNaN(ini.getTime()) || hojeIso(ini) !== dia) throw new Error("Dia inválido.");
  return { ini, fim: new Date(ini.getTime() + 86_400_000) };
}

/** "AAAA-MM-DD" de hoje em Brasília. */
export function hojeIso(agora = new Date()): string {
  return agora.toLocaleDateString("sv-SE", { timeZone: FUSO });
}

export const fmtHora = new Intl.DateTimeFormat("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: FUSO });
export const fmtData = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeZone: FUSO });
export const fmtDiaSemana = new Intl.DateTimeFormat("pt-BR", { weekday: "long", day: "numeric", month: "short", timeZone: FUSO });

/** "Quarta-feira, 2 de dez." com só a primeira letra maiúscula. */
export function diaPorExtenso(d: Date): string {
  const t = fmtDiaSemana.format(d);
  return t.charAt(0).toUpperCase() + t.slice(1);
}

/** Mês "AAAA-MM" do parâmetro, ou o mês atual (Brasília) se inválido. */
export function lerMes(valor: unknown, agora = new Date()): string {
  return typeof valor === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(valor) ? valor : hojeIso(agora).slice(0, 7);
}

/** Início do dia de hoje em Brasília. Algo previsto para hoje só atrasa a partir de amanhã. */
export const inicioDeHoje = (agora: Date) => new Date(`${hojeIso(agora)}T00:00:00-03:00`);
