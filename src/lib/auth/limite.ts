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

/** Login certo zera a contagem daquela conta naquele IP. */
export async function limparTentativas(email: string, ip: string) {
  await prisma.tentativaLogin.deleteMany({ where: { chave: `conta:${email}|${ip}` } });
}
