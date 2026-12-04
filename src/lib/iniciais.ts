/** Iniciais do nome para avatar (ignora "(exemplo)"). */
export function iniciais(nome: string): string {
  const partes = nome.replace(/\(.*?\)/g, "").trim().split(/\s+/).filter(Boolean);
  return ((partes[0]?.[0] ?? "") + (partes.length > 1 ? partes[partes.length - 1][0] : "")).toUpperCase() || "?";
}
