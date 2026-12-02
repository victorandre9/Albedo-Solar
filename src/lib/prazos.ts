const MS = { MINUTOS: 60_000, HORAS: 3_600_000, DIAS: 86_400_000, MESES: 30 * 86_400_000, ANOS: 365 * 86_400_000 } as const;

/** Converte um prazo configurado em milissegundos (mês = 30 dias, ano = 365, para alertas). */
export function prazoEmMs(p: { valor: number; unidade: keyof typeof MS }): number {
  return p.valor * MS[p.unidade];
}

/** Soma meses/anos de calendário (validades) ou duração fixa (minutos a dias). */
export function somarPrazo(data: Date, p: { valor: number; unidade: keyof typeof MS }): Date {
  const d = new Date(data);
  if (p.unidade === "MESES") d.setMonth(d.getMonth() + p.valor);
  else if (p.unidade === "ANOS") d.setFullYear(d.getFullYear() + p.valor);
  else return new Date(data.getTime() + prazoEmMs(p));
  return d;
}
