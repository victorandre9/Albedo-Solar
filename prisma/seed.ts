/**
 * Seed idempotente: cria a empresa piloto GreenSol com um usuário de EXEMPLO por perfil.
 * Senha vem de SEED_SENHA_PADRAO (nunca no código). Rodar: npm run db:seed
 */
import "dotenv/config";
import { prisma } from "@/lib/db";
import { provisionarEmpresa } from "@/servicos/empresa";
import { randomBytes } from "node:crypto";
import { gerarHashSenha } from "@/lib/auth/senha";
import { TEMA_GREENSOL } from "@/lib/tema/tema";
import type { Perfil } from "@/lib/perfis";
import { PRAZOS_PADRAO } from "@/lib/catalogo";
import { comercialDeExemplo } from "./exemplo-comercial";
import { operacaoDeExemplo } from "./exemplo-operacao";
import { financeiroDeExemplo } from "./exemplo-financeiro";
import { cicloDeExemplo } from "./exemplo-ciclo";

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
  { nome: "Felipe (exemplo)", email: `felipe@${DOMINIO}`, perfis: ["TECNICO"], regiao: "Barreiro" },
  { nome: "Renato (exemplo)", email: `renato@${DOMINIO}`, perfis: ["TECNICO"], regiao: "Contagem" },
  { nome: "Paula (exemplo)", email: `paula@${DOMINIO}`, perfis: ["ATENDENTE"] },
  { nome: "Engenheiro (exemplo)", email: `engenharia@${DOMINIO}`, perfis: ["ENGENHEIRO"] },
  { nome: "Financeiro (exemplo)", email: `financeiro@${DOMINIO}`, perfis: ["FINANCEIRO"] },
];

async function main() {
  const producao = process.env.VERCEL_ENV === "production" || process.env.NODE_ENV === "production";
  const permitido = ["sim", "1"].includes(process.env.SEED_PERMITIR_PRODUCAO ?? "") || process.env.MODO_DEMONSTRACAO !== "0";
  if (producao && !permitido) {
    console.log("[seed] Ambiente de produção: seed de exemplo não roda (defina SEED_PERMITIR_PRODUCAO=sim só para o piloto).");
    return;
  }
  // Sem senha definida: senha aleatória (a demonstração entra sem senha; ninguém sabe essa).
  const senha = process.env.SEED_SENHA_PADRAO || randomBytes(24).toString("base64url");
  if (senha.length < 10) throw new Error("SEED_SENHA_PADRAO precisa de no mínimo 10 caracteres.");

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
  // Marca e cores sempre do código; o visual padrão (clássico/moderno) que o dono escolheu fica.
  const estiloGuardado = (empresa.tema as { estilo?: unknown } | null)?.estilo;
  const estilo = estiloGuardado === "classico" || estiloGuardado === "moderno" ? estiloGuardado : undefined;
  await prisma.empresa.update({ where: { id: empresa.id }, data: { tema: { ...TEMA_GREENSOL.base, ...(estilo && { estilo }) } as object } });

  const senhaHash = await gerarHashSenha(senha);
  for (const u of EQUIPE) {
    await prisma.usuario.upsert({
      where: { email: u.email },
      update: {},
      create: { ...u, empresaId: empresa.id, senhaHash },
    });
  }
  console.log(`Equipe de exemplo pronta (${EQUIPE.length + 1} usuários, e-mails @${DOMINIO}).`);

  await catalogoEClientesDeExemplo(empresa.id);

  const carlos = await prisma.usuario.findUnique({ where: { email: `carlos@${DOMINIO}` } });
  if (carlos && (await prisma.visita.count({ where: { vendedorId: carlos.id } })) === 0) {
    const clientes = await prisma.cliente.findMany({ where: { empresaId: empresa.id }, include: { imoveis: { take: 1 } }, take: 3 });
    await prisma.cliente.updateMany({ where: { id: { in: clientes.map((c) => c.id) } }, data: { donoId: carlos.id } });
    const hoje = new Date().toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" });
    const horas = ["09:00", "11:00", "15:00"];
    await prisma.visita.createMany({
      data: clientes.map((c, i) => ({
        empresaId: empresa.id, vendedorId: carlos.id, clienteId: c.id, imovelId: c.imoveis[0]?.id,
        agendadaPara: new Date(`${hoje}T${horas[i]}:00-03:00`), objetivo: ["Apresentar proposta (exemplo)", "Visita técnica (exemplo)", "Renovação de laudo (exemplo)"][i],
      })),
    });
    console.log("Visitas de exemplo do Carlos criadas para hoje.");
  }

  const marcos = await prisma.usuario.findUnique({ where: { email: `marcos@${DOMINIO}` } });
  if (marcos && (await prisma.escalaPlantao.count({ where: { empresaId: empresa.id } })) === 0) {
    const dono = await prisma.usuario.findUniqueOrThrow({ where: { email: `dono@${DOMINIO}` } });
    const agora = Date.now();
    await prisma.escalaPlantao.create({
      data: { empresaId: empresa.id, tecnicoId: marcos.id, inicio: new Date(agora - 3_600_000), fim: new Date(agora + 12 * 3_600_000), observacao: "Plantão de exemplo", criadoPorId: dono.id },
    });
    console.log("Escala de plantão de exemplo criada.");
  }

  if ((await prisma.veiculo.count({ where: { empresaId: empresa.id } })) === 0) {
    // Frota e estoque de EXEMPLO.
    const almox = await prisma.localEstoque.create({ data: { empresaId: empresa.id, nome: "Almoxarifado", tipo: "ALMOXARIFADO" } });
    const disj = await prisma.itemCatalogo.findFirst({ where: { empresaId: empresa.id, codigo: "EX-DJ40" } });
    const cabo = await prisma.itemCatalogo.findFirst({ where: { empresaId: empresa.id, codigo: "EX-CB6" } });
    for (const v of [{ placa: "EXE1A23", modelo: "Fiorino (exemplo)", kmAtual: 48210 }, { placa: "EXE4B56", modelo: "Strada (exemplo)", kmAtual: 31500 }]) {
      const criado = await prisma.veiculo.create({ data: { ...v, empresaId: empresa.id } });
      const local = await prisma.localEstoque.create({ data: { empresaId: empresa.id, nome: `Veículo ${v.modelo} ${v.placa}`, tipo: "VEICULO", veiculoId: criado.id } });
      if (disj) await prisma.saldoEstoque.create({ data: { empresaId: empresa.id, localId: local.id, itemId: disj.id, quantidade: 1, minimo: 4 } });
      if (cabo) await prisma.saldoEstoque.create({ data: { empresaId: empresa.id, localId: local.id, itemId: cabo.id, quantidade: 30, minimo: 20 } });
    }
    if (disj) await prisma.saldoEstoque.create({ data: { empresaId: empresa.id, localId: almox.id, itemId: disj.id, quantidade: 20 } });
    if (cabo) await prisma.saldoEstoque.create({ data: { empresaId: empresa.id, localId: almox.id, itemId: cabo.id, quantidade: 200 } });
    console.log("Frota e estoque de exemplo criados.");
  }

  if ((await prisma.regraComissao.count({ where: { empresaId: empresa.id } })) === 0) {
    // Regras de EXEMPLO: o cliente ainda vai definir as reais.
    await prisma.regraComissao.createMany({
      data: [
        { empresaId: empresa.id, tipoVendedor: "EXTERNO", percentual: 5, percContrato: 30, percPagamento: 40, percConclusao: 30 },
        { empresaId: empresa.id, tipoVendedor: "INTERNO", percentual: 2, percContrato: 100, percPagamento: 0, percConclusao: 0 },
      ],
    });
    console.log("Regras de comissão de exemplo criadas.");
  }

  await comercialDeExemplo(empresa.id, DOMINIO);

  if ((await prisma.ferramenta.count({ where: { empresaId: empresa.id } })) === 0) {
    const umAno = new Date(Date.now() + 365 * 86_400_000);
    const quinzeDias = new Date(Date.now() + 15 * 86_400_000);
    await prisma.ferramenta.createMany({
      data: [
        { empresaId: empresa.id, codigo: "EXAMP1", nome: "Alicate amperímetro (exemplo)", tipo: "INSTRUMENTO", calibravel: true, calibracaoValidaAte: umAno, certificado: "EX-0001" },
        { empresaId: empresa.id, codigo: "EXTER2", nome: "Terrômetro (exemplo)", tipo: "INSTRUMENTO", calibravel: true, calibracaoValidaAte: quinzeDias, certificado: "EX-0002" },
        { empresaId: empresa.id, codigo: "EXFUR3", nome: "Furadeira de impacto (exemplo)" },
        { empresaId: empresa.id, codigo: "EXESC4", nome: "Escada de fibra 7 degraus (exemplo)" },
      ],
    });
    await prisma.bem.create({ data: { empresaId: empresa.id, codigo: "EXBEM1", nome: "Notebook do escritório (exemplo)", categoria: "Informática", local: "Escritório", valorAquisicaoCentavos: 450000, eventos: { create: { empresaId: empresa.id, tipo: "CADASTRO", detalhe: "Cadastro de exemplo", usuarioId: (await prisma.usuario.findUniqueOrThrow({ where: { email: `dono@${DOMINIO}` } })).id } } } });
    console.log("Ferramentas e patrimônio de exemplo criados.");
  }

  if ((await prisma.tipoEpi.count({ where: { empresaId: empresa.id } })) === 0) {
    const donoId = (await prisma.usuario.findUniqueOrThrow({ where: { email: `dono@${DOMINIO}` } })).id;
    const tecnicos = await prisma.usuario.findMany({ where: { empresaId: empresa.id, perfis: { has: "TECNICO" } } });
    const luva = await prisma.tipoEpi.create({ data: { empresaId: empresa.id, nome: "Luva isolante classe 0 (exemplo)", ca: "00000", validadeCA: new Date(Date.now() + 400 * 86_400_000), trocaDias: 180 } });
    await prisma.tipoEpi.create({ data: { empresaId: empresa.id, nome: "Capacete com jugular (exemplo)", ca: "00001", trocaDias: 730 } });
    const anoPassado = new Date(Date.now() - 300 * 86_400_000);
    for (const t of tecnicos) {
      // Exemplo: NR-10 em dia para todos; luva perto da troca para mostrar o alerta.
      await prisma.treinamento.create({ data: { empresaId: empresa.id, usuarioId: t.id, tipo: "NR10", realizadoEm: anoPassado, validoAte: new Date(anoPassado.getTime() + 730 * 86_400_000), entidade: "Entidade de exemplo", registradoPor: donoId } });
      await prisma.entregaEpi.create({ data: { empresaId: empresa.id, tipoEpiId: luva.id, usuarioId: t.id, entregueEm: new Date(Date.now() - 170 * 86_400_000), trocarAte: new Date(Date.now() + 10 * 86_400_000), entreguePor: donoId } });
    }
    await prisma.empresa.update({ where: { id: empresa.id }, data: { treinamentosEscala: ["NR10"] } });
    console.log("EPI e treinamentos de exemplo criados (escala exige NR-10).");
  }

  // Prazos novos de versões recentes (empresa já existente não os recebe no provisionamento).
  await prisma.prazo.createMany({ data: PRAZOS_PADRAO.map((p) => ({ ...p, empresaId: empresa.id })), skipDuplicates: true });

  if ((await prisma.projeto.count({ where: { empresaId: empresa.id } })) === 0) {
    const solar = await prisma.linhaServico.findFirst({ where: { empresaId: empresa.id, tipo: "ENERGIA_SOLAR" }, include: { etapas: { orderBy: { ordem: "asc" } } } });
    const cliente = await prisma.cliente.findFirst({ where: { empresaId: empresa.id }, orderBy: { criadoEm: "asc" } });
    const engId = (await prisma.usuario.findUniqueOrThrow({ where: { email: `engenharia@${DOMINIO}` } })).id;
    if (solar && cliente && solar.etapas.length) {
      const dia = 86_400_000, agora = Date.now();
      const proj = await prisma.projeto.create({
        data: {
          empresaId: empresa.id, numero: 1, clienteId: cliente.id, linhaId: solar.id, titulo: "Solar 6 kWp (exemplo)", valorCentavos: 2_890_000, responsavelId: engId,
          etapas: { create: solar.etapas.map((e, i) => ({ empresaId: empresa.id, nome: e.nome, ordem: i, iniciadaEm: i <= 6 ? new Date(agora - (40 - i * 4) * dia) : null, concluidaEm: i < 6 ? new Date(agora - (36 - i * 4) * dia) : null })) },
        },
      });
      await prisma.empresa.update({ where: { id: empresa.id }, data: { proximoNumeroProjeto: 2 } });
      const pr = await prisma.processoOrgao.create({ data: { empresaId: empresa.id, projetoId: proj.id, clienteId: cliente.id, orgao: "CEMIG", tipo: "Microgeração (exemplo)", protocolo: "EX-0001", status: "EM_ANALISE", abertoEm: new Date(agora - 16 * dia), prazoResposta: new Date(agora + 14 * dia), criadoPor: engId } });
      await prisma.eventoProcesso.createMany({ data: [
        { empresaId: empresa.id, processoId: pr.id, status: "ABERTO", detalhe: "Protocolo EX-0001 (exemplo)", em: new Date(agora - 16 * dia), usuarioId: engId },
        { empresaId: empresa.id, processoId: pr.id, status: "EM_ANALISE", detalhe: "Em análise (exemplo)", em: new Date(agora - 12 * dia), usuarioId: engId },
      ] });
      console.log("Obra e processo CEMIG de exemplo criados.");
    }
  }

  if ((await prisma.laudo.count({ where: { empresaId: empresa.id } })) === 0) {
    const clientes = await prisma.cliente.findMany({ where: { empresaId: empresa.id }, orderBy: { criadoEm: "asc" }, take: 2 });
    const engId = (await prisma.usuario.findUniqueOrThrow({ where: { email: `engenharia@${DOMINIO}` } })).id;
    const dia = 86_400_000, agora = Date.now();
    // Exemplo: um laudo vencendo em ~20 dias e outro em ~50, para a carteira de vencimentos.
    for (const [i, c] of clientes.entries()) {
      const insp = new Date(agora - (345 - i * 30) * dia);
      const validoAte = new Date(insp); validoAte.setFullYear(validoAte.getFullYear() + 1);
      await prisma.laudo.create({ data: {
        empresaId: empresa.id, numero: i + 1, clienteId: c.id, tipo: "SPDA", titulo: `SPDA – ${c.nome}`, status: "EMITIDO", responsavelId: engId,
        dataInspecao: insp, emitidoEm: insp, validoAte, conclusao: "CONFORME", parecer: "Laudo de exemplo.", valorCentavos: 220000,
      } });
    }
    await prisma.empresa.update({ where: { id: empresa.id }, data: { proximoNumeroLaudo: clientes.length + 1 } });
    console.log("Laudos de exemplo criados.");
  }

  if ((await prisma.contrato.count({ where: { empresaId: empresa.id } })) === 0) {
    const cliente = await prisma.cliente.findFirst({ where: { empresaId: empresa.id }, orderBy: { criadoEm: "asc" } });
    const linha = await prisma.linhaServico.findFirst({ where: { empresaId: empresa.id, tipo: "COMERCIAL" } });
    const donoId = (await prisma.usuario.findFirstOrThrow({ where: { empresaId: empresa.id, perfis: { has: "DONO" } } })).id;
    if (cliente) {
      const hoje = new Date();
      const inicio = new Date(Date.UTC(hoje.getUTCFullYear(), hoje.getUTCMonth() - 2, 1, 12));
      const proxima = new Date(Date.UTC(hoje.getUTCFullYear(), hoje.getUTCMonth(), hoje.getUTCDate() + 5, 12));
      await prisma.contrato.create({ data: {
        empresaId: empresa.id, numero: 1, clienteId: cliente.id, linhaId: linha?.id, titulo: "Manutenção mensal (exemplo)",
        escopo: "Revisão do quadro geral, reaperto, termografia visual e iluminação (exemplo).", valorMensalCentavos: 90000,
        intervaloMeses: 1, inicio, proximaVisita: proxima, diaVisita: proxima.getUTCDate(), criadoPorId: donoId,
      } });
      await prisma.empresa.update({ where: { id: empresa.id }, data: { proximoNumeroContrato: 2 } });
      await prisma.lancamento.create({ data: {
        empresaId: empresa.id, tipo: "DESPESA", categoria: "Aluguel e escritório", descricao: "Aluguel do galpão (exemplo)", valorCentavos: 350000,
        competencia: new Date(Date.UTC(hoje.getUTCFullYear(), hoje.getUTCMonth(), 5, 12)), vencimento: new Date(Date.UTC(hoje.getUTCFullYear(), hoje.getUTCMonth(), 10, 12)), criadoPorId: donoId,
      } });
      console.log("Contrato e lançamento de exemplo criados.");
    }
  }

  await operacaoDeExemplo(empresa.id, DOMINIO);
  await financeiroDeExemplo(empresa.id, DOMINIO);
  await cicloDeExemplo(empresa.id, DOMINIO);
}

/** Catálogo e clientes de EXEMPLO (só se a empresa ainda não tiver nenhum). Preços fictícios. */
async function catalogoEClientesDeExemplo(empresaId: string) {
  if ((await prisma.itemCatalogo.count({ where: { empresaId } })) === 0) {
    const linhas = Object.fromEntries((await prisma.linhaServico.findMany({ where: { empresaId } })).map((l) => [l.tipo, l.id]));
    const produtos = [
      { nome: "Disjuntor 40 A (exemplo)", codigo: "EX-DJ40", precoCentavos: 6500, custoCentavos: 3200 },
      { nome: "Chuveiro 7500 W (exemplo)", codigo: "EX-CH75", precoCentavos: 18900, custoCentavos: 11000 },
      { nome: "Cabo flexível 6 mm² (exemplo)", codigo: "EX-CB6", unidade: "m", precoCentavos: 900, custoCentavos: 450 },
      { nome: "Carregador veicular 7 kW (exemplo)", codigo: "EX-WB7", precoCentavos: 549000, custoCentavos: 380000, linhaId: linhas.CARREGADOR_VEICULAR },
    ];
    const criados: Record<string, string> = {};
    for (const p of produtos) {
      const i = await prisma.itemCatalogo.create({ data: { ...p, tipo: "PRODUTO", empresaId } });
      criados[p.codigo] = i.id;
    }
    const servicos = [
      { nome: "Trocar disjuntor (exemplo)", linhaId: linhas.RESIDENCIAL, precoCentavos: 18000, custoCentavos: 6000, tempoPadraoMin: 40, garantiaDias: 90, kit: [["EX-DJ40", 1]] },
      { nome: "Instalar chuveiro (exemplo)", linhaId: linhas.RESIDENCIAL, precoCentavos: 15000, custoCentavos: 5000, tempoPadraoMin: 60, garantiaDias: 90, kit: [["EX-CB6", 5]] },
      { nome: "Atendimento de plantão (exemplo)", linhaId: linhas.PLANTAO_24H, precoCentavos: 25000, custoCentavos: 9000, tempoPadraoMin: 60, garantiaDias: 30, kit: [] },
      { nome: "Laudo de SPDA (exemplo)", linhaId: linhas.LAUDO_TECNICO, precoCentavos: 220000, custoCentavos: 70000, tempoPadraoMin: 240, kit: [] },
      { nome: "Instalação de carregador veicular (exemplo)", linhaId: linhas.CARREGADOR_VEICULAR, precoCentavos: 120000, custoCentavos: 40000, tempoPadraoMin: 240, garantiaDias: 365, kit: [["EX-CB6", 15]] },
    ] as const;
    for (const { kit, ...s } of servicos) {
      const i = await prisma.itemCatalogo.create({ data: { ...s, tipo: "SERVICO", empresaId } });
      if (kit.length) {
        await prisma.composicaoItem.createMany({ data: kit.map(([cod, q]) => ({ empresaId, servicoId: i.id, materialId: criados[cod], quantidade: q })) });
      }
    }
    console.log("Catálogo de exemplo criado.");
  }
  if ((await prisma.cliente.count({ where: { empresaId } })) === 0) {
    const bh = { cidade: "Belo Horizonte", uf: "MG" };
    const clientes = [
      { nome: "Padaria Pão Nosso (exemplo)", tipo: "PJ" as const, whatsapp: "31900000001", origem: "WHATSAPP" as const, imovel: { logradouro: "Rua Exemplo", numero: "100", bairro: "Savassi", tipo: "COMERCIO" as const, tipoLigacao: "TRIFASICA" as const } },
      { nome: "Condomínio Ipê (exemplo)", tipo: "PJ" as const, telefone: "3130000002", origem: "INDICACAO" as const, imovel: { logradouro: "Av. Exemplo", numero: "2000", bairro: "Sion", tipo: "CONDOMINIO" as const, temSpda: true, cargaInstaladaKw: 85 } },
      { nome: "Juliana M. (exemplo)", tipo: "PF" as const, whatsapp: "31900000003", origem: "GOOGLE" as const, imovel: { logradouro: "Rua Modelo", numero: "45", bairro: "Buritis", tipo: "RESIDENCIA" as const, tipoLigacao: "BIFASICA" as const } },
    ];
    for (const { imovel, ...c } of clientes) {
      await prisma.cliente.create({ data: { ...c, empresaId, imoveis: { create: { ...imovel, ...bh, empresaId } } } });
    }
    console.log("Clientes de exemplo criados.");
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
