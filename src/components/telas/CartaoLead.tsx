import Link from "next/link";
import { MessageCircle, MapPinned, Phone, Search, Users, Globe, Camera, HelpCircle } from "lucide-react";
import { Selo } from "@/components/ui/primitivos";
import { Cronometro } from "@/components/ui/Cronometro";
import { BotaoEnviar, Formulario } from "@/components/ui/formulario";
import { ORIGEM } from "@/lib/rotulos-dominio";
import { formatarTelefone } from "@/lib/telefone";
import { acaoLead } from "@/app/(computador)/comercial/acoes";

const ICONE = { WHATSAPP: MessageCircle, TELEFONE: Phone, GOOGLE: Search, PAGINA_BAIRRO: MapPinned, INDICACAO: Users, INSTAGRAM: Camera, SITE: Globe, OUTRO: HelpCircle };

export type LeadResumo = {
  id: string; nome: string; origem: keyof typeof ORIGEM; bairro: string | null; mensagem: string | null; status: string;
  whatsapp: string | null; telefone: string | null; prazoResposta: Date | null; respondidoEm: Date | null;
  responsavel: { nome: string } | null; linha?: string | null;
};

export function CartaoLead({ l, agora, mostrarResponsavel = false }: { l: LeadResumo; agora: number; mostrarResponsavel?: boolean }) {
  const Icone = ICONE[l.origem];
  const aguardando = l.status === "NOVO" && !l.respondidoEm && l.prazoResposta;
  const contato = l.whatsapp ?? l.telefone;
  return (
    <li className="rounded-xl border border-borda p-3.5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <Link href={`/comercial/leads/${l.id}`} className="font-semibold hover:underline">{l.nome}</Link>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-texto-suave">
            <span className="inline-flex items-center gap-1"><Icone aria-hidden="true" size={15} /> {ORIGEM[l.origem]}</span>
            {l.bairro && <><span aria-hidden="true">·</span>{l.bairro}</>}
            {contato && <><span aria-hidden="true">·</span>{formatarTelefone(contato)}</>}
          </p>
        </div>
        {aguardando ? (
          <div className="text-right text-sm">
            <span className="block text-xs text-texto-suave">Responder em</span>
            <Cronometro segundosRestantes={Math.round((l.prazoResposta!.getTime() - agora) / 1000)} atencaoSegundos={4 * 60} className="text-lg" />
          </div>
        ) : (
          <Selo tom={l.status === "EM_ATENDIMENTO" ? "primaria" : "neutro"}>{l.status === "EM_ATENDIMENTO" ? "Em atendimento" : l.status === "NOVO" ? "Novo" : l.status}</Selo>
        )}
      </div>
      {l.mensagem && <p className="mt-2 text-sm">“{l.mensagem}”</p>}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {l.linha && <Selo tom="secundaria">{l.linha}</Selo>}
        {mostrarResponsavel && <Selo>{l.responsavel?.nome ?? "Sem responsável"}</Selo>}
        <span className="flex-1" />
        {l.status === "NOVO" && (
          <>
            <Formulario acao={acaoLead}>
              <input type="hidden" name="id" value={l.id} />
              <input type="hidden" name="acao" value="passar" />
              <BotaoEnviar variante="contorno" className="text-sm"><span className="sr-only">{l.nome}: </span>Passar</BotaoEnviar>
            </Formulario>
            <Formulario acao={acaoLead}>
              <input type="hidden" name="id" value={l.id} />
              <input type="hidden" name="acao" value="atender" />
              <BotaoEnviar className="text-sm"><span className="sr-only">{l.nome}: </span>Atender</BotaoEnviar>
            </Formulario>
          </>
        )}
        {l.status === "EM_ATENDIMENTO" && (
          <Link href={`/comercial/leads/${l.id}`} className="fundo-acao inline-flex min-h-11 items-center rounded-xl px-4 text-sm font-semibold text-sobre-acao">
            Concluir<span className="sr-only"> {l.nome}</span>
          </Link>
        )}
      </div>
    </li>
  );
}
