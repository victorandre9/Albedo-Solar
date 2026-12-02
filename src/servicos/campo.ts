import { z } from "zod";
import { prisma } from "@/lib/db";
import type { Contexto } from "./contexto";
import { ehViolacaoUnica, validar } from "./erros";
import { adicionarFotoOS, adicionarItemOS, assinarOS, concluirOS, exigirOSEmExecucao, iniciarOS } from "./ordens";
import { salvarArquivo } from "./arquivos";

/** Ação feita no campo, possivelmente sem sinal e enviada depois. O id é gerado no aparelho. */
const evento = z.discriminatedUnion("tipo", [
  z.object({ id: z.uuid(), tipo: z.literal("INICIAR"), osId: z.string().min(1), em: z.string().datetime().optional() }),
  z.object({ id: z.uuid(), tipo: z.literal("ITEM"), osId: z.string().min(1), dados: z.object({ itemCatalogoId: z.string().optional(), descricao: z.string().optional(), quantidade: z.number() }) }),
  z.object({ id: z.uuid(), tipo: z.literal("FOTO"), osId: z.string().min(1), dados: z.object({ base64: z.string().max(900_000), mime: z.string(), momento: z.enum(["ANTES", "DEPOIS", "OUTRO"]), legenda: z.string().optional() }) }),
  z.object({ id: z.uuid(), tipo: z.literal("ASSINATURA"), osId: z.string().min(1), dados: z.object({ base64: z.string().max(900_000), mime: z.string(), nome: z.string() }) }),
  z.object({ id: z.uuid(), tipo: z.literal("CONCLUIR"), osId: z.string().min(1), em: z.string().datetime().optional(), dados: z.object({ relatorio: z.string(), semAssinatura: z.string().optional() }) }),
]);

export type EventoCampoEntrada = z.input<typeof evento>;

/** Aplica o evento uma vez só (reenvios devolvem JA_RECEBIDO). Data do aparelho vale só para início e conclusão, limitada a agora. */
export async function processarEventoCampo(ctx: Contexto, entrada: EventoCampoEntrada): Promise<"PROCESSADO" | "JA_RECEBIDO"> {
  const ev = validar(evento, entrada);
  try {
    await prisma.eventoCampo.create({ data: { id: `${ctx.empresaId}:${ev.id}`, empresaId: ctx.empresaId, usuarioId: ctx.usuarioId, tipo: ev.tipo } });
  } catch (e) {
    if (ehViolacaoUnica(e)) return "JA_RECEBIDO";
    throw e;
  }
  // Data do aparelho vale só dentro de 48 h (feito sem sinal e enviado depois); fora disso, a do servidor.
  const quando = (s?: string) => {
    const agora = new Date();
    const d = s ? new Date(s) : agora;
    return d > agora || agora.getTime() - d.getTime() > 48 * 3_600_000 ? agora : d;
  };
  try {
    if (ev.tipo === "INICIAR") await iniciarOS(ctx, ev.osId, quando(ev.em));
    if (ev.tipo === "ITEM") await adicionarItemOS(ctx, ev.osId, ev.dados);
    if (ev.tipo === "FOTO") {
      await exigirOSEmExecucao(ctx, ev.osId);
      const a = await salvarArquivo(ctx, { tipo: ev.dados.mime, dados: Buffer.from(ev.dados.base64, "base64") });
      await adicionarFotoOS(ctx, ev.osId, { arquivoId: a.id, momento: ev.dados.momento, legenda: ev.dados.legenda });
    }
    if (ev.tipo === "ASSINATURA") {
      await exigirOSEmExecucao(ctx, ev.osId);
      const a = await salvarArquivo(ctx, { tipo: ev.dados.mime, dados: Buffer.from(ev.dados.base64, "base64") });
      await assinarOS(ctx, ev.osId, { arquivoId: a.id, nome: ev.dados.nome });
    }
    if (ev.tipo === "CONCLUIR") await concluirOS(ctx, ev.osId, ev.dados, quando(ev.em));
    return "PROCESSADO";
  } catch (e) {
    // Falhou: libera o id para o aparelho tentar de novo depois de corrigir.
    await prisma.eventoCampo.delete({ where: { id: `${ctx.empresaId}:${ev.id}` } }).catch(() => undefined);
    throw e;
  }
}
