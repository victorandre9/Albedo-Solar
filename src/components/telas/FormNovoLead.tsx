import { AreaTexto, Campo, Selecao } from "@/components/ui/campos";
import { BotaoEnviar, Formulario } from "@/components/ui/formulario";
import { ORIGEM, opcoes } from "@/lib/rotulos-dominio";
import { novoLead } from "@/app/(computador)/comercial/acoes";

export function FormNovoLead({ linhas }: { linhas: { id: string; nome: string }[] }) {
  return (
    <Formulario acao={novoLead} className="grid grid-cols-1 gap-3 sm:grid-cols-2" rotulo="Novo lead">
      <div className="sm:col-span-2"><Campo rotulo="Nome" nome="nome" required idCampo="lead-nome" /></div>
      <Selecao rotulo="Origem" nome="origem" opcoes={opcoes(ORIGEM)} defaultValue="WHATSAPP" idCampo="lead-origem" />
      <Selecao rotulo="Linha de serviço" nome="linhaId" vazio="Não definido" opcoes={linhas.map((l) => ({ valor: l.id, rotulo: l.nome }))} idCampo="lead-linha" />
      <Campo rotulo="WhatsApp" nome="whatsapp" type="tel" idCampo="lead-whatsapp" />
      <Campo rotulo="Bairro" nome="bairro" idCampo="lead-bairro" ajuda="Usado na distribuição por região." />
      <div className="sm:col-span-2"><AreaTexto rotulo="Solicitação do cliente" nome="mensagem" idCampo="lead-mensagem" /></div>
      <div><BotaoEnviar>Registrar e distribuir</BotaoEnviar></div>
    </Formulario>
  );
}
