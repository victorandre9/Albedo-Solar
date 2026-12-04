import { lerMes } from "./datas";
import { lerPeriodo } from "./periodo";
import type { FiltroDetalhe } from "@/servicos/placar";

type Busca = Record<string, string | string[] | undefined>;
const um = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

/**
 * Lê da URL do detalhe o período (mês, atalho ou datas) e os filtros.
 * Devolve o período para o serviço e a query que reconstrói o mesmo período nos links.
 */
export function lerBuscaDetalhe(sp: Busca, agora: Date) {
  const filtro = { pessoa: um(sp.pessoa), grupo: um(sp.grupo), cliente: um(sp.cliente), linha: um(sp.linha) };
  if (!um(sp.mes) && (um(sp.p) || (um(sp.de) && um(sp.ate)))) {
    const p = lerPeriodo({ p: um(sp.p), de: um(sp.de), ate: um(sp.ate) }, agora);
    const quando = p.chave === "personalizado" ? `de=${p.deIso}&ate=${p.ateIso}` : `p=${p.chave}`;
    return { periodo: { de: p.de, ate: p.ate, rotulo: p.rotulo }, quando, rotulo: p.rotulo, mes: null, filtro };
  }
  const mes = lerMes(um(sp.mes), agora);
  return { periodo: { mes }, quando: mes, rotulo: null, mes, filtro };
}

/**
 * Endereço do detalhe ("de onde vem o número"). `quando`: mês AAAA-MM ou a query do período (p=30d, de=…&ate=…).
 * `base` muda para a versão do celular (técnico e vendedor).
 */
export function hrefDetalhe(chave: string, quando: string, filtro: FiltroDetalhe = {}, base = "/painel/detalhe") {
  const q = /^\d{4}-\d{2}$/.test(quando) ? new URLSearchParams({ mes: quando }) : new URLSearchParams(quando);
  for (const [k, v] of Object.entries(filtro)) if (v) q.set(k, v);
  return `${base}/${chave.toLowerCase()}?${q.toString()}`;
}

