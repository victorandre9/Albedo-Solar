import "server-only";
import { prisma } from "@/lib/db";

/**
 * Limite de tentativas de login guardado no Postgres (vale para todas as instâncias).
 * Duas chaves: e-mail+IP (força bruta numa conta) e IP (varredura de muitos e-mails).
 * Por e-mail+IP, quem ataca de outro IP não trava a conta da vítima.
 */
export const LIMITES_LOGIN = { porEmailIp: 5, porIp: 30, janelaMin: 15 };

export async function registrarTentativa(email: string, ip: string): Promise<boolean> {
  const desde = new Date(Date.now() - LIMITES_LOGIN.janelaMin * 60_000);
  const chaveConta = `conta:${email}|${ip}`;
  const chaveIp = `ip:${ip}`;
  await prisma.tentativaLogin.createMany({ data: [{ chave: chaveConta }, { chave: chaveIp }] });
  const [conta, porIp] = await Promise.all([
    prisma.tentativaLogin.count({ where: { chave: chaveConta, criadaEm: { gte: desde } } }),
    prisma.tentativaLogin.count({ where: { chave: chaveIp, criadaEm: { gte: desde } } }),
  ]);
  // Poda barata e ocasional das tentativas antigas.
  if (Math.random() < 0.05) {
    await prisma.tentativaLogin.deleteMany({ where: { criadaEm: { lt: new Date(Date.now() - 86_400_000) } } });
  }
  return conta <= LIMITES_LOGIN.porEmailIp && porIp <= LIMITES_LOGIN.porIp;
}

/** Limite genérico por chave (ex.: ações públicas), separado do login. */
export async function limitar(chave: string, maximo: number, janelaMin = 15): Promise<boolean> {
  const desde = new Date(Date.now() - janelaMin * 60_000);
  await prisma.tentativaLogin.create({ data: { chave } });
  return (await prisma.tentativaLogin.count({ where: { chave, criadaEm: { gte: desde } } })) <= maximo;
}

/** IP do cliente informado pela plataforma (na Vercel, x-real-ip é definido por ela). */
export function ipDe(h: Headers): string {
  return h.get("x-real-ip") ?? h.get("x-forwarded-for")?.split(",").at(-1)?.trim() ?? "desconhecido";
}

/** Login certo zera a contagem daquela conta naquele IP e não conta no limite do IP (troca de usuário não trava). */
export async function limparTentativas(email: string, ip: string) {
  const ultimaDoIp = await prisma.tentativaLogin.findFirst({ where: { chave: `ip:${ip}` }, orderBy: { criadaEm: "desc" }, select: { id: true } });
  await prisma.tentativaLogin.deleteMany({ where: { OR: [{ chave: `conta:${email}|${ip}` }, ...(ultimaDoIp ? [{ id: ultimaDoIp.id }] : [])] } });
}
