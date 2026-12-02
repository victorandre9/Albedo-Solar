"use client";

import { createContext, useActionState, useContext, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import type { EstadoAcao } from "@/lib/acao";

type Acao = (estado: EstadoAcao, dados: FormData) => Promise<EstadoAcao>;

const ContextoFormulario = createContext<EstadoAcao>({});

/** Erro de validação do campo, vindo do último envio do formulário. */
export function useErroCampo(nome: string): string | undefined {
  return useContext(ContextoFormulario).campos?.[nome];
}

/** Formulário ligado a uma Server Action, com mensagem de erro/sucesso acessível. */
export function Formulario({
  acao,
  children,
  className = "",
  rotulo,
}: {
  acao: Acao;
  children: ReactNode;
  className?: string;
  rotulo?: string;
}) {
  const [estado, enviar] = useActionState(acao, {});
  return (
    <form action={enviar} className={className} aria-label={rotulo} noValidate>
      <ContextoFormulario value={estado}>{children}</ContextoFormulario>
      <Mensagem estado={estado} />
    </form>
  );
}

export function Mensagem({ estado }: { estado: EstadoAcao }) {
  if (estado.erro)
    return (
      <p role="alert" className="mt-2 rounded-lg bg-perigo-suave px-3 py-2 text-sm text-perigo">
        {estado.erro}
      </p>
    );
  if (estado.ok)
    return (
      <p role="status" className="mt-2 text-sm text-primaria-texto">
        {estado.ok}
      </p>
    );
  return null;
}

export function BotaoEnviar({
  children,
  variante = "acao",
  className = "",
  name,
  value,
}: {
  children: ReactNode;
  variante?: "acao" | "contorno" | "perigo";
  className?: string;
  name?: string;
  value?: string;
}) {
  const { pending } = useFormStatus();
  const estilo = {
    acao: "fundo-acao text-sobre-acao",
    contorno: "border border-borda-forte bg-superficie text-texto",
    perigo: "border border-perigo bg-superficie text-perigo",
  }[variante];
  return (
    <button
      type="submit"
      name={name}
      value={value}
      disabled={pending}
      aria-busy={pending}
      className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 font-semibold disabled:opacity-60 ${estilo} ${className}`}
    >
      {pending ? "Salvando…" : children}
    </button>
  );
}
