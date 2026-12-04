import { AreaTexto, Campo, Selecao } from "@/components/ui/campos";
import { LIGACAO, TIPO_IMOVEL, opcoes } from "@/lib/rotulos-dominio";

type Imovel = Partial<{
  apelido: string | null; tipo: string; logradouro: string; numero: string | null; complemento: string | null;
  bairro: string; cidade: string; uf: string; cep: string | null; tipoLigacao: string | null; padraoEntrada: string | null;
  cargaInstaladaKw: number | null; quadro: string | null; temSpda: boolean; temSolar: boolean; potenciaSolarKwp: number | null;
  temCarregador: boolean; observacoes: string | null;
}>;

const SIM_NAO = [{ valor: "nao", rotulo: "Não" }, { valor: "sim", rotulo: "Sim" }];
const sn = (b?: boolean) => (b ? "sim" : "nao");

/** Campos de endereço e (opcionalmente) dados elétricos do imóvel. Prefixo evita colisão com os campos do cliente. */
/** idPrefixo: quando há outro formulário com os mesmos nomes na página, só os ids mudam. */
export function CamposImovel({ i = {}, prefixo = "", eletricos = true, idPrefixo }: { i?: Imovel; prefixo?: string; eletricos?: boolean; idPrefixo?: string }) {
  const n = (c: string) => `${prefixo}${c}`;
  const id = (c: string) => (idPrefixo ? { idCampo: `${idPrefixo}${c}` } : {});
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-6">
      <div className="sm:col-span-4"><Campo rotulo="Rua / avenida" nome={n("logradouro")} {...id("logradouro")} defaultValue={i.logradouro} /></div>
      <div className="sm:col-span-2"><Campo rotulo="Número" nome={n("numero")} {...id("numero")} defaultValue={i.numero ?? ""} /></div>
      <div className="sm:col-span-3"><Campo rotulo="Complemento" nome={n("complemento")} {...id("complemento")} defaultValue={i.complemento ?? ""} /></div>
      <div className="sm:col-span-3"><Campo rotulo="Bairro" nome={n("bairro")} {...id("bairro")} defaultValue={i.bairro} /></div>
      <div className="sm:col-span-3"><Campo rotulo="Cidade" nome={n("cidade")} {...id("cidade")} defaultValue={i.cidade ?? "Belo Horizonte"} /></div>
      <div className="sm:col-span-1"><Campo rotulo="UF" nome={n("uf")} {...id("uf")} maxLength={2} defaultValue={i.uf ?? "MG"} /></div>
      <div className="sm:col-span-2"><Campo rotulo="CEP" nome={n("cep")} {...id("cep")} inputMode="numeric" defaultValue={i.cep ?? ""} /></div>
      <div className="sm:col-span-3"><Selecao rotulo="Tipo de imóvel" nome={n("tipo")} {...id("tipo")} opcoes={opcoes(TIPO_IMOVEL)} defaultValue={i.tipo ?? "RESIDENCIA"} /></div>
      <div className="sm:col-span-3"><Campo rotulo="Apelido (opcional)" nome={n("apelido")} {...id("apelido")} defaultValue={i.apelido ?? ""} ajuda="Ex.: Loja Centro, Casa de praia." /></div>
      {eletricos && (
        <>
          <div className="sm:col-span-2"><Selecao rotulo="Ligação" nome={n("tipoLigacao")} {...id("tipoLigacao")} vazio="Não informado" opcoes={opcoes(LIGACAO)} defaultValue={i.tipoLigacao ?? ""} /></div>
          <div className="sm:col-span-2"><Campo rotulo="Carga instalada (kW)" nome={n("cargaInstaladaKw")} {...id("cargaInstaladaKw")} inputMode="decimal" defaultValue={i.cargaInstaladaKw ?? ""} /></div>
          <div className="sm:col-span-2"><Campo rotulo="Padrão de entrada" nome={n("padraoEntrada")} {...id("padraoEntrada")} defaultValue={i.padraoEntrada ?? ""} /></div>
          <div className="sm:col-span-6"><Campo rotulo="Quadro de distribuição" nome={n("quadro")} {...id("quadro")} defaultValue={i.quadro ?? ""} ajuda="Ex.: 12 circuitos, DR geral, barramento trifásico." /></div>
          <div className="sm:col-span-2"><Selecao rotulo="Tem SPDA (para-raios)" nome={n("temSpda")} {...id("temSpda")} opcoes={SIM_NAO} defaultValue={sn(i.temSpda)} /></div>
          <div className="sm:col-span-2"><Selecao rotulo="Tem energia solar" nome={n("temSolar")} {...id("temSolar")} opcoes={SIM_NAO} defaultValue={sn(i.temSolar)} /></div>
          <div className="sm:col-span-2"><Campo rotulo="Potência solar (kWp)" nome={n("potenciaSolarKwp")} {...id("potenciaSolarKwp")} inputMode="decimal" defaultValue={i.potenciaSolarKwp ?? ""} /></div>
          <div className="sm:col-span-2"><Selecao rotulo="Tem carregador veicular" nome={n("temCarregador")} {...id("temCarregador")} opcoes={SIM_NAO} defaultValue={sn(i.temCarregador)} /></div>
          <div className="sm:col-span-6"><AreaTexto rotulo="Observações do imóvel" nome={n("observacoes")} {...id("observacoes")} defaultValue={i.observacoes ?? ""} /></div>
        </>
      )}
    </div>
  );
}
