"use client";

import { useErroCampo, useValorCampo } from "./formulario";
import type { InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from "react";

const BASE =
  "mt-1 block w-full min-h-11 rounded-xl border border-borda-forte bg-superficie px-3 text-texto placeholder:text-texto-suave aria-[invalid=true]:border-perigo";

type Comum = { rotulo: string; nome: string; erro?: string; ajuda?: ReactNode; /** Chave do erro, quando difere do nome do campo. */ nomeErro?: string; /** id do elemento quando o nome se repete no formulário. */ idCampo?: string };

function Moldura({ rotulo, nome, erro, ajuda, children, idCampo }: Comum & { children: ReactNode }) {
  const id = idCampo ?? nome;
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="text-sm font-semibold">
        {rotulo}
      </label>
      {children}
      {ajuda && !erro && <p id={`${id}-ajuda`} className="mt-1 text-xs text-texto-suave">{ajuda}</p>}
      {erro && <p id={`${id}-erro`} className="mt-1 text-xs font-semibold text-perigo">{erro}</p>}
    </div>
  );
}

function aria(nome: string, erro?: string, ajuda?: ReactNode, id = nome) {
  return {
    id,
    name: nome,
    "aria-invalid": erro ? true : undefined,
    "aria-describedby": erro ? `${id}-erro` : ajuda ? `${id}-ajuda` : undefined,
  } as const;
}

export function Campo({ rotulo, nome, erro, ajuda, nomeErro, idCampo, ...resto }: Comum & InputHTMLAttributes<HTMLInputElement>) {
  const erroCtx = useErroCampo(nomeErro ?? nome);
  erro ??= erroCtx;
  const enviado = useValorCampo(nome);
  const valorInicial = typeof enviado === "string" ? { defaultValue: enviado } : {};
  return (
    <Moldura rotulo={rotulo} nome={nome} erro={erro} ajuda={ajuda} idCampo={idCampo}>
      <input {...aria(nome, erro, ajuda, idCampo)} className={BASE} {...resto} {...(resto.type === "password" ? {} : valorInicial)} />
    </Moldura>
  );
}

export function AreaTexto({ rotulo, nome, erro, ajuda, idCampo, ...resto }: Comum & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const erroCtx = useErroCampo(nome);
  erro ??= erroCtx;
  const enviado = useValorCampo(nome);
  const valorInicial = typeof enviado === "string" ? { defaultValue: enviado } : {};
  return (
    <Moldura rotulo={rotulo} nome={nome} erro={erro} ajuda={ajuda} idCampo={idCampo}>
      <textarea {...aria(nome, erro, ajuda, idCampo)} className={`${BASE} py-2`} rows={3} {...resto} {...valorInicial} />
    </Moldura>
  );
}

export function Selecao({
  rotulo,
  nome,
  erro,
  ajuda,
  opcoes,
  vazio,
  idCampo,
  ...resto
}: Comum & SelectHTMLAttributes<HTMLSelectElement> & { opcoes: { valor: string; rotulo: string }[]; vazio?: string }) {
  const erroCtx = useErroCampo(nome);
  erro ??= erroCtx;
  const enviado = useValorCampo(nome);
  const valorInicial = typeof enviado === "string" ? { defaultValue: enviado } : {};
  return (
    <Moldura rotulo={rotulo} nome={nome} erro={erro} ajuda={ajuda} idCampo={idCampo}>
      <select {...aria(nome, erro, ajuda, idCampo)} className={BASE} {...resto} {...valorInicial}>
        {vazio !== undefined && <option value="">{vazio}</option>}
        {opcoes.map((o) => (
          <option key={o.valor} value={o.valor}>
            {o.rotulo}
          </option>
        ))}
      </select>
    </Moldura>
  );
}

export function Marcacoes({
  rotulo,
  nome,
  opcoes,
  marcadas = [],
  erro,
}: {
  rotulo: string;
  nome: string;
  opcoes: { valor: string; rotulo: string }[];
  marcadas?: string[];
  erro?: string;
}) {
  const erroCtx = useErroCampo(nome);
  erro ??= erroCtx;
  const enviado = useValorCampo(nome);
  if (enviado !== undefined) marcadas = [enviado].flat();
  return (
    <fieldset className="min-w-0" aria-invalid={erro ? true : undefined} aria-describedby={erro ? `${nome}-erro` : undefined}>
      <legend className="text-sm font-semibold">{rotulo}</legend>
      <div className="mt-1 flex flex-wrap gap-2">
        {opcoes.map((o) => (
          <label key={o.valor} className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-borda-forte bg-superficie px-3 text-sm">
            <input key={`${o.valor}-${marcadas.includes(o.valor)}`} type="checkbox" name={nome} value={o.valor} defaultChecked={marcadas.includes(o.valor)} className="size-4 accent-[var(--cor-primaria)]" />
            {o.rotulo}
          </label>
        ))}
      </div>
      {erro && <p id={`${nome}-erro`} className="mt-1 text-xs font-semibold text-perigo">{erro}</p>}
    </fieldset>
  );
}
