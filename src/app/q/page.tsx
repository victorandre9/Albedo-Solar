import { redirect } from "next/navigation";

/** Formulário "digitar código" cai aqui e segue para /q/CODIGO. */
export default async function CodigoDigitado({ searchParams }: PageProps<"/q">) {
  const { codigo } = await searchParams;
  const c = typeof codigo === "string" ? codigo.trim().toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 12) : "";
  redirect(c ? `/q/${c}` : "/tecnico/mais");
}
