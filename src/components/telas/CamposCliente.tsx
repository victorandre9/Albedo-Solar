import { AreaTexto, Campo, Selecao } from "@/components/ui/campos";
import { ORIGEM, opcoes } from "@/lib/rotulos-dominio";
import { formatarDocumento } from "@/lib/documento";
import { formatarTelefone } from "@/lib/telefone";

type Cliente = Partial<{
  tipo: string; nome: string; documento: string | null; telefone: string | null; whatsapp: string | null;
  email: string | null; origem: string | null; observacoes: string | null;
}>;

export function CamposCliente({ c = {} }: { c?: Cliente }) {
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-6">
      <div className="sm:col-span-2"><Selecao rotulo="Tipo" nome="tipo" opcoes={[{ valor: "PF", rotulo: "Pessoa física" }, { valor: "PJ", rotulo: "Empresa (PJ)" }]} defaultValue={c.tipo ?? "PF"} /></div>
      <div className="sm:col-span-4"><Campo rotulo="Nome" nome="nome" required defaultValue={c.nome} /></div>
      <div className="sm:col-span-2"><Campo rotulo="CPF ou CNPJ (opcional)" nome="documento" inputMode="numeric" defaultValue={c.documento ? formatarDocumento(c.documento) : ""} /></div>
      <div className="sm:col-span-2"><Campo rotulo="WhatsApp" nome="whatsapp" type="tel" defaultValue={c.whatsapp ? formatarTelefone(c.whatsapp) : ""} /></div>
      <div className="sm:col-span-2"><Campo rotulo="Telefone" nome="telefone" type="tel" defaultValue={c.telefone ? formatarTelefone(c.telefone) : ""} /></div>
      <div className="sm:col-span-3"><Campo rotulo="E-mail" nome="email" type="email" defaultValue={c.email ?? ""} /></div>
      <div className="sm:col-span-3"><Selecao rotulo="Como conheceu a empresa" nome="origem" vazio="Não informado" opcoes={opcoes(ORIGEM)} defaultValue={c.origem ?? ""} /></div>
      <div className="sm:col-span-6"><AreaTexto rotulo="Observações" nome="observacoes" defaultValue={c.observacoes ?? ""} /></div>
    </div>
  );
}
