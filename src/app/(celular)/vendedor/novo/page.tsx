import type { Metadata } from "next";
import { CabecalhoCelular } from "@/components/layout/ShellCelular";
import { AreaTexto, Campo, Selecao } from "@/components/ui/campos";
import { BotaoEnviar, Formulario } from "@/components/ui/formulario";
import { exigirApp } from "@/lib/acesso-celular";
import { listarLinhas } from "@/servicos/configuracao";
import { negocioRapido } from "../acoes";

export const metadata: Metadata = { title: "Novo negócio" };

export default async function NovoNegocio() {
  const ctx = await exigirApp("vendedor");
  const linhas = await listarLinhas(ctx, { soAtivas: true });
  return (
    <>
      <CabecalhoCelular linha="Cliente novo direto na sua carteira" titulo="Novo negócio" />
      <main className="px-3.5 py-3">
        <Formulario acao={negocioRapido} className="relevo flex flex-col gap-3 rounded-[18px] border border-borda bg-superficie p-4" rotulo="Novo negócio">
          <Campo rotulo="Nome" nome="nome" required autoComplete="off" />
          <Campo rotulo="WhatsApp" nome="whatsapp" type="tel" inputMode="tel" />
          <Campo rotulo="Bairro" nome="bairro" />
          <Selecao rotulo="Interesse" nome="linhaId" vazio="Ainda não sei" opcoes={linhas.map((l) => ({ valor: l.id, rotulo: l.nome }))} />
          <AreaTexto rotulo="Anotações (consumo, conta de luz, telhado…)" nome="mensagem" />
          <p className="text-xs text-texto-suave">Foto da conta de luz chega junto com o envio de fotos das ordens de serviço (Fase 5).</p>
          <BotaoEnviar className="w-full">Salvar e agendar visita</BotaoEnviar>
        </Formulario>
      </main>
    </>
  );
}
