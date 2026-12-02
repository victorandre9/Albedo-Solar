/** Telefones são gravados só com dígitos (busca funciona) e formatados na exibição. */
export function digitosTelefone(v: string): string {
  let d = v.replace(/\D/g, "");
  if ((d.length === 12 || d.length === 13) && d.startsWith("55")) d = d.slice(2);
  return d;
}

export function formatarTelefone(v: string): string {
  const d = digitosTelefone(v);
  if (d.length === 11) return d.replace(/(\d{2})(\d{5})(\d{4})/, "($1) $2-$3");
  if (d.length === 10) return d.replace(/(\d{2})(\d{4})(\d{4})/, "($1) $2-$3");
  return v;
}

export function linkWhatsapp(v?: string | null): string | null {
  if (!v) return null;
  const d = digitosTelefone(v);
  return d.length >= 10 ? `https://wa.me/55${d}` : null;
}
