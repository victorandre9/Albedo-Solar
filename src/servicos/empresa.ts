import { z } from "zod";
import { prisma } from "@/lib/db";
import { gerarHashSenha } from "@/lib/auth/senha";
import { LINHAS_PADRAO, PRAZOS_PADRAO } from "@/lib/catalogo";
import { conflito, ehViolacaoUnica, validar } from "./erros";

const esquema = z.object({
  nome: z.string().trim().min(2, "Informe o nome da empresa."),
  slug: z.string().trim().toLowerCase().regex(/^[a-z0-9-]{2,40}$/, "Identificador: letras minúsculas, números e hífen."),
  dono: z.object({
    nome: z.string().trim().min(2, "Informe o nome do responsável."),
    email: z.string().trim().toLowerCase().email("E-mail inválido."),
    senha: z.string().min(10, "A senha precisa de pelo menos 10 caracteres."),
  }),
});

/** Cria uma empresa cliente já pronta para uso: linhas, etapas, prazos padrão e o usuário dono. */
export async function provisionarEmpresa(entrada: z.input<typeof esquema>) {
  const d = validar(esquema, entrada);
  const senhaHash = await gerarHashSenha(d.dono.senha);
  try {
    return await prisma.$transaction(async (tx) => {
      const empresa = await tx.empresa.create({ data: { nome: d.nome, slug: d.slug } });
      for (const [ordem, l] of LINHAS_PADRAO.entries()) {
        const linha = await tx.linhaServico.create({
          data: { empresaId: empresa.id, tipo: l.tipo, nome: l.nome, fluxos: l.fluxos, ordem },
        });
        await tx.etapaLinha.createMany({
          data: l.etapas.map((nome, i) => ({ empresaId: empresa.id, linhaId: linha.id, nome, ordem: i })),
        });
      }
      await tx.prazo.createMany({ data: PRAZOS_PADRAO.map((p) => ({ ...p, empresaId: empresa.id })) });
      const dono = await tx.usuario.create({
        data: { empresaId: empresa.id, nome: d.dono.nome, email: d.dono.email, senhaHash, perfis: ["DONO"] },
        select: { id: true, nome: true, email: true },
      });
      return { empresa, dono };
    });
  } catch (e) {
    if (ehViolacaoUnica(e)) throw conflito("Já existe empresa com esse identificador ou usuário com esse e-mail.");
    throw e;
  }
}
