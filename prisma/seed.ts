/**
 * Seed idempotente: cria a empresa piloto GreenSol com um usuário de EXEMPLO por perfil.
 * Senha vem de SEED_SENHA_PADRAO (nunca no código). Rodar: npm run db:seed
 */
import "dotenv/config";
import { prisma } from "@/lib/db";
import { provisionarEmpresa } from "@/servicos/empresa";
import { gerarHashSenha } from "@/lib/auth/senha";
import { TEMA_GREENSOL } from "@/lib/tema/tema";
import type { Perfil } from "@/lib/perfis";

const DOMINIO = "greensol.exemplo";

const EQUIPE: { nome: string; email: string; perfis: Perfil[]; regiao?: string }[] = [
  { nome: "Gestora Comercial (exemplo)", email: `gestor@${DOMINIO}`, perfis: ["GESTOR_COMERCIAL"] },
  { nome: "Ana (exemplo)", email: `ana@${DOMINIO}`, perfis: ["VENDEDOR_INTERNO"] },
  { nome: "Bruna (exemplo)", email: `bruna@${DOMINIO}`, perfis: ["VENDEDOR_INTERNO"] },
  { nome: "Caio (exemplo)", email: `caio@${DOMINIO}`, perfis: ["VENDEDOR_INTERNO"] },
  { nome: "Carlos (exemplo)", email: `carlos@${DOMINIO}`, perfis: ["VENDEDOR_EXTERNO"], regiao: "Centro-Sul" },
  { nome: "Rafael (exemplo)", email: `rafael@${DOMINIO}`, perfis: ["VENDEDOR_EXTERNO"], regiao: "Pampulha" },
  { nome: "Júlia (exemplo)", email: `julia@${DOMINIO}`, perfis: ["VENDEDOR_EXTERNO"], regiao: "Barreiro" },
  { nome: "Pedro (exemplo)", email: `pedro@${DOMINIO}`, perfis: ["VENDEDOR_EXTERNO"], regiao: "Venda Nova" },
  { nome: "Lúcia (exemplo)", email: `lucia@${DOMINIO}`, perfis: ["VENDEDOR_EXTERNO"], regiao: "Contagem" },
  { nome: "Atendente (exemplo)", email: `atendimento@${DOMINIO}`, perfis: ["ATENDENTE"] },
  { nome: "Marcos (exemplo)", email: `marcos@${DOMINIO}`, perfis: ["TECNICO"], regiao: "Centro-Sul" },
  { nome: "Diego (exemplo)", email: `diego@${DOMINIO}`, perfis: ["TECNICO"], regiao: "Pampulha" },
  { nome: "Engenheiro (exemplo)", email: `engenharia@${DOMINIO}`, perfis: ["ENGENHEIRO"] },
  { nome: "Financeiro (exemplo)", email: `financeiro@${DOMINIO}`, perfis: ["FINANCEIRO"] },
];

async function main() {
  const producao = process.env.VERCEL_ENV === "production" || process.env.NODE_ENV === "production";
  if (producao && process.env.SEED_PERMITIR_PRODUCAO !== "sim") {
    console.log("[seed] Ambiente de produção: seed de exemplo não roda (defina SEED_PERMITIR_PRODUCAO=sim só para o piloto).");
    return;
  }
  const senha = process.env.SEED_SENHA_PADRAO;
  if (!senha || senha.length < 10) throw new Error("Defina SEED_SENHA_PADRAO (mínimo 10 caracteres).");

  let empresa = await prisma.empresa.findUnique({ where: { slug: "greensol" } });
  if (!empresa) {
    const r = await provisionarEmpresa({
      nome: "GreenSol Soluções em Energia",
      slug: "greensol",
      dono: { nome: "Dono GreenSol (exemplo)", email: `dono@${DOMINIO}`, senha },
    });
    empresa = r.empresa;
    console.log("Empresa GreenSol criada.");
  }
  await prisma.empresa.update({ where: { id: empresa.id }, data: { tema: TEMA_GREENSOL.base as object } });

  const senhaHash = await gerarHashSenha(senha);
  for (const u of EQUIPE) {
    await prisma.usuario.upsert({
      where: { email: u.email },
      update: {},
      create: { ...u, empresaId: empresa.id, senhaHash },
    });
  }
  console.log(`Equipe de exemplo pronta (${EQUIPE.length + 1} usuários, e-mails @${DOMINIO}).`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
