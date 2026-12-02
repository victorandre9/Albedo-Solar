import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BotaoLink, CabecalhoPagina, Cartao } from "@/components/ui/primitivos";
import { AreaTexto } from "@/components/ui/campos";
import { BotaoEnviar, Formulario } from "@/components/ui/formulario";
import { exigirModulo } from "@/lib/sessao";
import { listarLinhas } from "@/servicos/configuracao";
import { salvarEtapasLinha } from "../../acoes";

export const metadata: Metadata = { title: "Etapas da linha" };

export default async function EtapasLinha({ params }: PageProps<"/configuracoes/linhas/[id]">) {
  const ctx = await exigirModulo("configuracoes");
  const { id } = await params;
  const linha = (await listarLinhas(ctx)).find((l) => l.id === id);
  if (!linha) notFound();
  return (
    <>
      <CabecalhoPagina sobretitulo="Configurações · Linhas de serviço" titulo={linha.nome} acoes={<BotaoLink href="/configuracoes" variante="contorno">Voltar</BotaoLink>} />
      <Cartao titulo="Etapas" idTitulo="etapas">
        <Formulario acao={salvarEtapasLinha} className="flex flex-col gap-3" rotulo="Etapas da linha">
          <>
              <input type="hidden" name="id" value={linha.id} />
              <AreaTexto rotulo="Uma etapa por linha, na ordem" nome="etapas" rows={12} defaultValue={linha.etapas.map((x) => x.nome).join("\n")} />
              <div>
                <BotaoEnviar>Salvar etapas</BotaoEnviar>
              </div>
            </>
        </Formulario>
      </Cartao>
    </>
  );
}
