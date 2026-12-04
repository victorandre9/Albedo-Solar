import { AreaTexto, Campo, Selecao } from "@/components/ui/campos";
import { centavosParaReais } from "@/lib/dinheiro";

type Item = Partial<{
  tipo: string; nome: string; codigo: string | null; descricao: string | null; linhaId: string | null; unidade: string;
  precoCentavos: number; custoCentavos: number; tempoPadraoMin: number | null; garantiaDias: number | null;
}>;

export function CamposItem({ i = {}, linhas, tipo }: { i?: Item; linhas: { id: string; nome: string }[]; tipo: "SERVICO" | "PRODUTO" }) {
  const servico = tipo === "SERVICO";
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-6">
      <div className="sm:col-span-4"><Campo rotulo="Nome" nome="nome" required defaultValue={i.nome} /></div>
      <div className="sm:col-span-2"><Campo rotulo="Código (opcional)" nome="codigo" defaultValue={i.codigo ?? ""} /></div>
      <div className="sm:col-span-3"><Selecao rotulo="Linha de serviço" nome="linhaId" vazio="Todas / nenhuma" opcoes={linhas.map((l) => ({ valor: l.id, rotulo: l.nome }))} defaultValue={i.linhaId ?? ""} /></div>
      <div className="sm:col-span-3"><Campo rotulo="Unidade" nome="unidade" defaultValue={i.unidade ?? (servico ? "un" : "un")} ajuda="un, m, h, kWp, kit…" /></div>
      <div className="sm:col-span-3"><Campo rotulo="Preço de venda (R$)" nome="preco" nomeErro="precoCentavos" inputMode="decimal" required defaultValue={i.precoCentavos != null ? centavosParaReais(i.precoCentavos) : ""} /></div>
      <div className="sm:col-span-3"><Campo rotulo="Custo (R$)" nome="custo" nomeErro="custoCentavos" inputMode="decimal" defaultValue={i.custoCentavos != null ? centavosParaReais(i.custoCentavos) : ""} ajuda="Usado no cálculo de margem." /></div>
      {servico && (
        <>
          <div className="sm:col-span-3"><Campo rotulo="Tempo padrão (minutos)" nome="tempoPadraoMin" type="number" min={0} defaultValue={i.tempoPadraoMin ?? ""} /></div>
          <div className="sm:col-span-3"><Campo rotulo="Garantia (dias)" nome="garantiaDias" type="number" min={0} defaultValue={i.garantiaDias ?? ""} ajuda="Em branco: usa a garantia padrão da empresa." /></div>
        </>
      )}
      <div className="sm:col-span-6"><AreaTexto rotulo="Descrição" nome="descricao" defaultValue={i.descricao ?? ""} /></div>
    </div>
  );
}
