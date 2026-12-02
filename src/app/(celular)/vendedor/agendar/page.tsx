import type { Metadata } from "next";
import { CabecalhoCelular } from "@/components/layout/ShellCelular";
import { Campo, Selecao } from "@/components/ui/campos";
import { BotaoEnviar, Formulario } from "@/components/ui/formulario";
import { exigirApp } from "@/lib/acesso-celular";
import { buscarClientes } from "@/servicos/clientes";
import { hojeIso } from "@/lib/datas";
import { agoraMs } from "@/lib/tempo";
import { agendar } from "../acoes";

export const metadata: Metadata = { title: "Agendar visita" };

export default async function Agendar({ searchParams }: PageProps<"/vendedor/agendar">) {
  const ctx = await exigirApp("vendedor");
  const sp = await searchParams;
  const clienteId = typeof sp.clienteId === "string" ? sp.clienteId : "";
  const r = await buscarClientes(ctx, {});
  return (
    <>
      <CabecalhoCelular linha={sp.novo ? "Cliente cadastrado na sua carteira" : "Carteira"} titulo="Agendar visita" />
      <main className="px-3.5 py-3">
        <Formulario acao={agendar} className="relevo flex flex-col gap-3 rounded-[18px] border border-borda bg-superficie p-4" rotulo="Agendar visita">
          <Selecao rotulo="Cliente" nome="clienteId" vazio="Escolha" opcoes={r.itens.map((c) => ({ valor: c.id, rotulo: c.nome }))} defaultValue={clienteId} />
          <div className="grid grid-cols-2 gap-2">
            <Campo rotulo="Dia" nome="dia" nomeErro="agendadaPara" type="date" defaultValue={hojeIso(new Date(agoraMs()))} />
            <Campo rotulo="Hora" nome="hora" type="time" defaultValue="09:00" />
          </div>
          <Campo rotulo="Objetivo" nome="objetivo" placeholder="Ex.: levar proposta, visita técnica" />
          <BotaoEnviar className="w-full">Agendar</BotaoEnviar>
        </Formulario>
      </main>
    </>
  );
}
