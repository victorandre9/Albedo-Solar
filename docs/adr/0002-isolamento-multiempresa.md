# ADR 0002: Isolamento por empresa no cliente Prisma

**Data:** 2026-12-02 · **Status:** aceito

## Decisão
Toda tabela de negócio tem `empresaId`. O código de negócio usa `dbDaEmpresa(empresaId)` (extensão do Prisma em `src/lib/db/escopo.ts`), que:
- adiciona `AND empresaId = <empresa>` em toda leitura, atualização e exclusão (inclusive `findUnique`/`update` por id);
- grava o `empresaId` do escopo em toda criação, ignorando o informado.

O `empresaId` vem sempre da sessão (`obterContexto`), nunca do formulário. O cliente sem escopo (`prisma`) fica restrito a login, provisionamento, seeds e testes.

## Limites conhecidos
- Escritas aninhadas (`create` dentro de `create`) precisam informar `empresaId` manualmente.
- `$queryRaw` não passa pela extensão: filtrar por empresa à mão.
- Defesa adicional possível depois: Row Level Security no Postgres.

Testes: `src/lib/db/escopo.int.test.ts`.
