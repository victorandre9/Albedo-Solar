import { redirect } from "next/navigation";
import { obterContexto } from "@/lib/sessao";
import { rotaInicial } from "@/lib/permissoes";

export default async function Inicio() {
  const ctx = await obterContexto();
  redirect(rotaInicial(ctx.perfis));
}
