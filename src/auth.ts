import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { z } from "zod";
import { authConfig } from "./auth.config";
import { autenticar } from "@/servicos/autenticacao";
import { ipDe, limitar, limparTentativas, registrarTentativa } from "@/lib/auth/limite";
import { prisma } from "@/lib/db";
import { modoDemonstracao, PERFIS_DEMONSTRACAO } from "@/lib/demonstracao";

const credenciais = z.object({
  email: z.string().trim().toLowerCase().email(),
  senha: z.string().min(1).max(200),
});

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  providers: [
    Credentials({
      credentials: { email: {}, senha: {} },
      async authorize(entrada, requisicao) {
        const r = credenciais.safeParse(entrada);
        if (!r.success) return null;
        const ip = requisicao?.headers ? ipDe(requisicao.headers as Headers) : "desconhecido";
        if (!(await registrarTentativa(r.data.email, ip))) return null;
        const u = await autenticar(r.data.email, r.data.senha);
        if (!u) return null;
        await limparTentativas(r.data.email, ip);
        return { id: u.id, name: u.nome, email: u.email, empresaId: u.empresaId, perfis: u.perfis };
      },
    }),
    // Protótipo: entra numa conta de exemplo fixa, sem senha. Só com o modo demonstração ligado.
    Credentials({
      id: "demonstracao",
      credentials: { perfil: {} },
      async authorize(entrada, requisicao) {
        if (!modoDemonstracao()) return null;
        const perfil = PERFIS_DEMONSTRACAO.find((p) => p.chave === entrada?.perfil);
        if (!perfil) return null;
        const ip = requisicao?.headers ? ipDe(requisicao.headers as Headers) : "desconhecido";
        if (!(await limitar(`demo:${ip}`, 120))) return null;
        const u = await prisma.usuario.findUnique({ where: { email: perfil.email }, select: { id: true, nome: true, email: true, empresaId: true, perfis: true, ativo: true } });
        if (!u?.ativo) return null;
        return { id: u.id, name: u.nome, email: u.email, empresaId: u.empresaId, perfis: u.perfis };
      },
    }),
  ],
});
