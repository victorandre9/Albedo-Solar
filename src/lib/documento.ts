/** CPF/CNPJ: validação pelos dígitos verificadores (sem consulta externa). */

export function normalizarDocumento(v: string): string {
  return v.replace(/\D/g, "");
}

function digito(base: string, pesos: number[]): number {
  const soma = [...base].reduce((t, c, i) => t + Number(c) * pesos[i], 0);
  const resto = soma % 11;
  return resto < 2 ? 0 : 11 - resto;
}

export function cpfValido(v: string): boolean {
  const d = normalizarDocumento(v);
  if (d.length !== 11 || /^(\d)\1+$/.test(d)) return false;
  const d1 = digito(d.slice(0, 9), [10, 9, 8, 7, 6, 5, 4, 3, 2]);
  const d2 = digito(d.slice(0, 10), [11, 10, 9, 8, 7, 6, 5, 4, 3, 2]);
  return d.endsWith(`${d1}${d2}`);
}

export function cnpjValido(v: string): boolean {
  const d = normalizarDocumento(v);
  if (d.length !== 14 || /^(\d)\1+$/.test(d)) return false;
  const d1 = digito(d.slice(0, 12), [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]);
  const d2 = digito(d.slice(0, 13), [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]);
  return d.endsWith(`${d1}${d2}`);
}

export function formatarDocumento(v: string): string {
  const d = normalizarDocumento(v);
  if (d.length === 11) return d.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4");
  if (d.length === 14) return d.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, "$1.$2.$3/$4-$5");
  return v;
}
