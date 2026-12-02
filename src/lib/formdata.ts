/** Leitura de campos de formulário (FormData) para as Server Actions. */

export type ValoresFormulario = Record<string, string | string[]>;

/** Copia os campos do formulário, sem nada que pareça senha. */
export function valoresDe(f: FormData): ValoresFormulario {
  const v: ValoresFormulario = {};
  for (const chave of new Set(f.keys())) {
    if (/senha|password/i.test(chave) || chave.startsWith("$")) continue;
    const todos = f.getAll(chave).filter((x): x is string => typeof x === "string");
    v[chave] = todos.length > 1 ? todos : (todos[0] ?? "");
  }
  return v;
}

/** Lê campos de FormData como texto (vazio vira undefined). */
export function texto(f: FormData, nome: string): string | undefined {
  const v = f.get(nome);
  return typeof v === "string" && v.trim() !== "" ? v : undefined;
}

/** Número vindo de input type=number (ponto decimal) ou digitado com vírgula decimal. */
export function numero(f: FormData, nome: string): number | undefined {
  const v = texto(f, nome);
  if (v === undefined) return undefined;
  const t = v.trim();
  if (!/^-?\d+([.,]\d+)?$/.test(t)) return NaN;
  return Number(t.replace(",", "."));
}

/** Texto cru: "" quando enviado vazio (para apagar), undefined quando o campo não veio. */
export function textoCru(f: FormData, nome: string): string | undefined {
  const v = f.get(nome);
  return typeof v === "string" ? v : undefined;
}

/** "sim"/"nao" explícitos; qualquer outra coisa ou ausência = não muda. */
export function simNao(f: FormData, nome: string): boolean | undefined {
  const v = f.get(nome);
  return v === "sim" ? true : v === "nao" ? false : undefined;
}

export function lista(f: FormData, nome: string): string[] {
  return f.getAll(nome).filter((v): v is string => typeof v === "string" && v !== "");
}
