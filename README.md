# Albedo

Gestão para empresas de serviços elétricos multisserviço, com a marca de cada cliente (white-label). Cliente piloto: GreenSol (BH Eletricista).

**Posicionamento:** o Albedo é um **complemento** ao sistema que o cliente já usa. Não emite nem recebe nota fiscal e não tem parte fiscal. O financeiro é gerencial (valores, custos, margem) e exporta para o sistema fiscal do cliente.

Plano completo do produto: [docs/PLANO.md](docs/PLANO.md).

## Situação

Fases entregues: **0** (fundação) e **1** (banco, login multiempresa, perfis e configuração). Detalhes em [docs/PLANO.md](docs/PLANO.md#13-fases).

- Login em `/entrar` (e-mail e senha). Cada perfil cai na sua tela inicial.
- Menu mostra só o que o perfil pode ver; rota sem permissão responde 404.
- Configurações (só dono): modo de carteira, tempos, linhas de serviço e etapas, usuários e perfis, prazos e validades.

## Rodar

Precisa de Postgres. Copie `.env.example` para `.env` e preencha.

```bash
npm install              # também gera o Prisma Client
npm run db:migrar        # aplica as migrations no banco do .env
npm run db:seed          # GreenSol + um usuário de exemplo por perfil (@greensol.exemplo)
npm run dev              # http://localhost:3000
```

Testes: unidade (jsdom) e integração (Postgres real em `.env.test`, banco com `test` no nome).

```bash
npm test                 # tudo
npm run test:unidade
npm run test:integracao
npm run lint && npm run typecheck && npm run build
```

Arquitetura: isolamento por empresa em `src/lib/db/escopo.ts` ([ADR 0002](docs/adr/0002-isolamento-multiempresa.md)); serviços com regras em `src/servicos/` (recebem o `Contexto` da sessão); Server Actions finas chamam os serviços.

## Estrutura

```
src/
  app/
    (computador)/   layout com menu lateral: painel, comercial, módulos futuros
    (celular)/      layouts com barra inferior: tecnico, vendedor
    manifest.ts     PWA
  components/
    layout/         MenuLateral, BarraInferior, ShellCelular, Marca
    ui/             primitivos, Cronometro, Icone
    telas/          telas compartilhadas
  lib/
    tema/           tokens por empresa + validação de contraste AA
    navegacao.ts    menu e abas, com fase de cada módulo
    exemplo/        dados de exemplo (marcados)
docs/PLANO.md       plano do produto
.claude/            skills, agentes e comandos (ver .claude/README.md)
```

## Tema por empresa

Cores ficam em `src/lib/tema/tema.ts` e viram variáveis `--cor-*`. Componentes usam só classes ligadas a essas variáveis (`bg-acao`, `text-primaria-texto`…). `criarTema` recusa tema sem contraste AA e escolhe a cor de botão que passa AA.

## Variáveis de ambiente

Ver [.env.example](.env.example). Obrigatórias: `DATABASE_URL`, `DATABASE_URL_UNPOOLED`, `AUTH_SECRET`. Opcional: `SEED_SENHA_PADRAO`.
