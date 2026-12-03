"use client";

import { useEffect, useState, useTransition } from "react";
import { Camera, Check, Plus } from "lucide-react";
import { comprimirFoto, enviarEvento as enviarCru, pendentes, recusados, type EventoCampo, type ResultadoEnvio } from "@/lib/campo-cliente";
import { Assinatura } from "./Assinatura";

type Item = { id: string; descricao: string; quantidade: number };
type Foto = { id: string; momento: string; arquivoId?: string; local?: string };
type Catalogo = { id: string; nome: string; unidade: string; tipo: string };

export type DadosExecucao = {
  id: string;
  usuarioId: string;
  status: "AGENDADA" | "EM_EXECUCAO" | "CONCLUIDA" | "CANCELADA";
  itens: Item[];
  fotos: Foto[];
  assinado: boolean;
  catalogo: Catalogo[];
};

const CLASSE_BOTAO = "fundo-acao flex min-h-12 w-full items-center justify-center gap-2 rounded-xl text-base font-bold text-sobre-acao disabled:opacity-60";

/**
 * Execução da OS no celular. Cada ação vai pela fila de campo: com sinal, salva na hora;
 * sem sinal, fica guardada e aparece aqui como "guardado no aparelho".
 */
export function ExecucaoOS({ os }: { os: DadosExecucao }) {
  const [status, setStatus] = useState(os.status);
  const [itens, setItens] = useState<(Item & { guardado?: boolean })[]>(os.itens);
  const [fotos, setFotos] = useState<(Foto & { guardado?: boolean })[]>(os.fotos);
  const [assinado, setAssinado] = useState(os.assinado);
  const [msg, setMsg] = useState<{ tipo: "erro" | "ok"; texto: string } | null>(null);
  const [pendente, iniciar] = useTransition();
  const [itemId, setItemId] = useState("");
  const [qtd, setQtd] = useState("1");
  const [nomeAssinou, setNomeAssinou] = useState("");
  const [relatorio, setRelatorio] = useState("");
  const [semAssinatura, setSemAssinatura] = useState("");

  // Quando a fila desta OS esvazia sem recusas, o que estava "guardado" já foi aceito.
  useEffect(() => {
    const verificar = () =>
      Promise.all([pendentes(os.usuarioId), recusados(os.usuarioId)])
        .then(([p, r]) => {
          if (r.some((x) => x.osId === os.id)) {
            setMsg({ tipo: "erro", texto: "Um registro desta OS não foi aceito. Consulte o aviso no topo da tela e refaça." });
            return;
          }
          if (!p.some((x) => x.osId === os.id)) {
            setItens((x) => (x.some((i) => i.guardado) ? x.map((i) => ({ ...i, guardado: false })) : x));
            setFotos((x) => (x.some((f) => f.guardado) ? x.map((f) => ({ ...f, guardado: false })) : x));
          }
        })
        .catch(() => {});
    window.addEventListener("albedo-fila", verificar);
    return () => window.removeEventListener("albedo-fila", verificar);
  }, [os.id, os.usuarioId]);

  function tratar(r: ResultadoEnvio, ok: string, aplicar: (guardado: boolean) => void) {
    if (typeof r === "object") {
      setMsg({ tipo: "erro", texto: r.erro });
      return;
    }
    aplicar(r === "na-fila");
    setMsg({ tipo: "ok", texto: r === "na-fila" ? `${ok} Salvo no aparelho; será enviado quando houver conexão.` : ok });
  }

  const acao = (fn: () => Promise<void>) => iniciar(fn);
  const enviarEvento = (e: Omit<EventoCampo, "id" | "usuarioId">) => enviarCru({ ...e, usuarioId: os.usuarioId });

  return (
    <div className="flex flex-col gap-3">
      {msg && <p role={msg.tipo === "erro" ? "alert" : "status"} className={`rounded-lg px-3 py-2 text-sm ${msg.tipo === "erro" ? "bg-perigo-suave text-perigo" : "fundo-primaria-suave text-primaria-texto"}`}>{msg.texto}</p>}

      {status === "AGENDADA" && (
        <button className={CLASSE_BOTAO} disabled={pendente} onClick={() => acao(async () => tratar(await enviarEvento({ tipo: "INICIAR", osId: os.id }), "OS iniciada.", () => setStatus("EM_EXECUCAO")))}>
          Iniciar serviço
        </button>
      )}

      {status !== "CANCELADA" && (
        <section aria-labelledby="fotos" className="relevo rounded-[18px] border border-borda bg-superficie p-4">
          <h2 id="fotos" className="font-bold">Fotos ({fotos.length})</h2>
          <div className="mt-2 grid grid-cols-3 gap-2">
            {fotos.map((f) => (
              <figure key={f.id} className="relative">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={f.local ?? `/api/arquivos/${f.arquivoId}`} alt={`Foto ${f.momento.toLowerCase()}`} className="aspect-square w-full rounded-lg object-cover" />
                <figcaption className="text-xs text-texto-suave">{f.momento === "ANTES" ? "Antes" : f.momento === "DEPOIS" ? "Depois" : "Outra"}{f.guardado ? " · guardada" : ""}</figcaption>
              </figure>
            ))}
          </div>
          {status === "EM_EXECUCAO" && (
            <div className="mt-3 grid grid-cols-2 gap-2">
              {(["ANTES", "DEPOIS"] as const).map((m) => (
                <label key={m} className="flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-xl border border-borda-forte bg-superficie font-semibold">
                  <Camera aria-hidden="true" size={18} /> Foto {m === "ANTES" ? "antes" : "depois"}
                  <input
                    type="file"
                    accept="image/*"
                    capture="environment"
                    className="sr-only"
                    onChange={(e) => {
                      const arq = e.target.files?.[0];
                      e.target.value = "";
                      if (!arq) return;
                      acao(async () => {
                        const { base64, mime } = await comprimirFoto(arq);
                        const local = `data:${mime};base64,${base64}`;
                        tratar(await enviarEvento({ tipo: "FOTO", osId: os.id, dados: { base64, mime, momento: m } }), "Foto salva.", (g) =>
                          setFotos((x) => [...x, { id: crypto.randomUUID(), momento: m, local, guardado: g }]),
                        );
                      });
                    }}
                  />
                </label>
              ))}
            </div>
          )}
        </section>
      )}

      <section aria-labelledby="itens" className="relevo rounded-[18px] border border-borda bg-superficie p-4">
        <h2 id="itens" className="font-bold">Serviços e materiais</h2>
        <ul className="mt-2 flex flex-col gap-1 text-sm">
          {itens.map((i) => <li key={i.id}>{i.quantidade.toLocaleString("pt-BR")} × {i.descricao}{i.guardado ? " · guardado" : ""}</li>)}
          {itens.length === 0 && <li className="text-texto-suave">Nenhum item ainda.</li>}
        </ul>
        {status === "EM_EXECUCAO" && (
          <div className="mt-3 grid grid-cols-[minmax(0,1fr)_5rem] gap-2">
            <label className="sr-only" htmlFor="os-item">Item</label>
            <select id="os-item" value={itemId} onChange={(e) => setItemId(e.target.value)} className="min-h-12 w-full min-w-0 rounded-xl border border-borda-forte bg-superficie px-2">
              <option value="">Escolha serviço ou material</option>
              {os.catalogo.map((c) => <option key={c.id} value={c.id}>{c.tipo === "SERVICO" ? "Serviço" : "Material"}: {c.nome} ({c.unidade})</option>)}
            </select>
            <label className="sr-only" htmlFor="os-qtd">Quantidade</label>
            <input id="os-qtd" value={qtd} onChange={(e) => setQtd(e.target.value)} inputMode="decimal" className="min-h-12 w-full min-w-0 rounded-xl border border-borda-forte bg-superficie px-2 text-center" />
            <button
              className="col-span-2 flex min-h-12 items-center justify-center gap-2 rounded-xl border border-borda-forte bg-superficie font-semibold disabled:opacity-50"
              disabled={!itemId || pendente}
              onClick={() =>
                acao(async () => {
                  const c = os.catalogo.find((x) => x.id === itemId)!;
                  const quantidade = Number(qtd.replace(",", "."));
                  tratar(await enviarEvento({ tipo: "ITEM", osId: os.id, dados: { itemCatalogoId: itemId, quantidade } }), "Item incluído.", (g) => {
                    setItens((x) => [...x, { id: crypto.randomUUID(), descricao: c.nome, quantidade, guardado: g }]);
                    setItemId("");
                    setQtd("1");
                  });
                })
              }
            >
              <Plus aria-hidden="true" size={18} /> Incluir
            </button>
          </div>
        )}
      </section>

      {status === "EM_EXECUCAO" && (
        <section aria-labelledby="assinatura" className="relevo rounded-[18px] border border-borda bg-superficie p-4">
          <h2 id="assinatura" className="font-bold">Assinatura do cliente</h2>
          {assinado ? (
            <p className="mt-2 flex items-center gap-2 text-primaria-texto"><Check aria-hidden="true" size={18} /> Assinado</p>
          ) : (
            <>
              <label htmlFor="quem" className="mt-2 block text-sm font-semibold">Nome de quem assina</label>
              <input id="quem" value={nomeAssinou} onChange={(e) => setNomeAssinou(e.target.value)} className="mb-2 mt-1 block min-h-12 w-full rounded-xl border border-borda-forte bg-superficie px-3" />
              <Assinatura
                desabilitado={nomeAssinou.trim().length < 2 || pendente}
                aoConfirmar={(base64) =>
                  acao(async () => tratar(await enviarEvento({ tipo: "ASSINATURA", osId: os.id, dados: { base64, mime: "image/png", nome: nomeAssinou } }), "Assinatura salva.", () => setAssinado(true)))
                }
              />
            </>
          )}
        </section>
      )}

      {status === "EM_EXECUCAO" && (
        <section aria-labelledby="concluir" className="relevo rounded-[18px] border border-borda bg-superficie p-4">
          <h2 id="concluir" className="font-bold">Concluir</h2>
          <label htmlFor="rel" className="mt-2 block text-sm font-semibold">O que foi feito</label>
          <textarea id="rel" rows={3} value={relatorio} onChange={(e) => setRelatorio(e.target.value)} className="mt-1 block w-full rounded-xl border border-borda-forte bg-superficie px-3 py-2" />
          {!assinado && (
            <>
              <label htmlFor="sem" className="mt-2 block text-sm font-semibold">Sem assinatura? Explique</label>
              <input id="sem" value={semAssinatura} onChange={(e) => setSemAssinatura(e.target.value)} placeholder="Ex.: cliente ausente, porteiro recebeu" className="mt-1 block min-h-12 w-full rounded-xl border border-borda-forte bg-superficie px-3" />
            </>
          )}
          <button
            className={`${CLASSE_BOTAO} mt-3`}
            disabled={pendente || relatorio.trim().length < 3 || (!assinado && semAssinatura.trim().length < 3)}
            onClick={() =>
              acao(async () =>
                tratar(await enviarEvento({ tipo: "CONCLUIR", osId: os.id, dados: { relatorio, semAssinatura: assinado ? undefined : semAssinatura } }), "OS concluída.", () => setStatus("CONCLUIDA")),
              )
            }
          >
            Concluir OS
          </button>
        </section>
      )}
      {status === "CONCLUIDA" && <p className="fundo-primaria-suave rounded-xl p-4 font-semibold text-primaria-texto">OS concluída.</p>}
    </div>
  );
}
