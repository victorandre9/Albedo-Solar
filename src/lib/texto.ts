/** Normaliza para comparar nomes (sem acento, minúsculo, espaços simples). */
export function normalizar(v: string): string {
  return v.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
}
