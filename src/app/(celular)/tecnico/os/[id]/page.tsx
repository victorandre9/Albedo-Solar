import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { MapPin, Navigation, Phone } from "lucide-react";
import { CabecalhoCelular } from "@/components/layout/ShellCelular";
import { ExecucaoOS } from "@/components/telas/ExecucaoOS";
import { exigirApp } from "@/lib/acesso-celular";
import { obterOS } from "@/servicos/ordens";
import { ErroDominio } from "@/servicos/erros";
import { dbDaEmpresa } from "@/lib/db";
import { enderecoTexto, linkRota } from "@/lib/rota";

export const metadata: Metadata = { title: "Ordem de serviço" };

export default async function OSTecnico({ params }: PageProps<"/tecnico/os/[id]">) {
  const ctx = await exigirApp("tecnico");
  const { id } = await params;
  const os = await obterOS(ctx, id).catch((e) => {
    if (e instanceof ErroDominio) notFound();
    throw e;
  });
  const catalogo = await dbDaEmpresa(ctx.empresaId).itemCatalogo.findMany({ where: { ativo: true }, select: { id: true, nome: true, unidade: true, tipo: true }, orderBy: [{ tipo: "asc" }, { nome: "asc" }] });
  const end = os.imovel ? enderecoTexto(os.imovel) : null;
  const rota = end ? linkRota([end]) : null;
  const fone = os.cliente?.whatsapp ?? os.cliente?.telefone;
  return (
    <>
      <CabecalhoCelular linha={`OS #${os.numero} · ${os.cliente?.nome ?? ""}`} titulo={os.titulo} />
      <main className="flex flex-col gap-3 px-3.5 py-3">
        {end && <p className="flex items-center gap-1 text-sm text-texto-suave"><MapPin aria-hidden="true" size={16} /> {end}</p>}
        {os.descricao && <p className="text-sm">{os.descricao}</p>}
        <div className="flex gap-2">
          {rota && <a href={rota} target="_blank" rel="noopener noreferrer" className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl border border-borda-forte bg-superficie font-semibold"><Navigation aria-hidden="true" size={18} /> Rota</a>}
          {fone && <a href={`tel:${fone}`} aria-label="Ligar para o cliente" className="flex min-h-12 w-12 items-center justify-center rounded-xl border border-borda-forte bg-superficie"><Phone aria-hidden="true" size={20} /></a>}
        </div>
        <ExecucaoOS
          os={{
            id: os.id,
            usuarioId: ctx.usuarioId,
            status: os.status,
            itens: os.itens.map((i) => ({ id: i.id, descricao: i.descricao, quantidade: i.quantidade })),
            fotos: os.fotos.map((f) => ({ id: f.id, momento: f.momento, arquivoId: f.arquivoId })),
            assinado: Boolean(os.assinaturaId),
            catalogo,
          }}
        />
      </main>
    </>
  );
}
