import { FUSO, hojeIso } from "./datas";

export const PERIODOS = [
  { v: "mes", r: "Este mês" },
  { v: "anterior", r: "Mês passado" },
  { v: "30d", r: "Últimos 30 dias" },
] as const;

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const inicioDia = (iso: string) => new Date(`${iso}T00:00:00-03:00`);
const nomeMes = new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric", timeZone: FUSO });

/**
 * Período de relatório no horário de Brasília: [de, ate) com ate exclusivo.
 * Aceita atalho (mes, anterior, 30d) ou datas de/ate (ate inclusivo na tela).
 */
export function lerPeriodo(sp: { p?: string | string[]; de?: string | string[]; ate?: string | string[] }, agora = new Date()) {
  const um = (v?: string | string[]) => (Array.isArray(v) ? v[0] : v);
  const de = um(sp.de);
  const ate = um(sp.ate);
  if (de && ate && ISO.test(de) && ISO.test(ate)) {
    const ini = inicioDia(de);
    const fim = new Date(inicioDia(ate).getTime() + 86_400_000);
    // data impossível (31/02) vira outro dia no Date: confere a volta
    if (!Number.isNaN(ini.getTime()) && hojeIso(ini) === de && hojeIso(inicioDia(ate)) === ate && fim > ini) return { chave: "personalizado", de: ini, ate: fim, deIso: de, ateIso: ate, rotulo: `${de.split("-").reverse().join("/")} a ${ate.split("-").reverse().join("/")}` };
  }
  const hoje = hojeIso(agora);
  const [a, m] = hoje.split("-").map(Number);
  const mes = (ano: number, mes0: number) => `${ano + Math.floor(mes0 / 12)}-${String(((mes0 % 12) + 12) % 12 + 1).padStart(2, "0")}-01`;
  const p = um(sp.p);
  if (p === "30d") {
    const ini = new Date(inicioDia(hoje).getTime() - 29 * 86_400_000);
    return { chave: "30d", de: ini, ate: new Date(inicioDia(hoje).getTime() + 86_400_000), deIso: hojeIso(ini), ateIso: hoje, rotulo: "Últimos 30 dias" };
  }
  const desloc = p === "anterior" ? -1 : 0;
  const ini = inicioDia(mes(a, m - 1 + desloc));
  const fim = inicioDia(mes(a, m + desloc));
  const rot = ((t) => t.charAt(0).toUpperCase() + t.slice(1))(nomeMes.format(new Date(ini.getTime() + 12 * 3_600_000)));
  return { chave: p === "anterior" ? "anterior" : "mes", de: ini, ate: fim, deIso: hojeIso(ini), ateIso: hojeIso(new Date(fim.getTime() - 1)), rotulo: rot.charAt(0).toUpperCase() + rot.slice(1) };
}
