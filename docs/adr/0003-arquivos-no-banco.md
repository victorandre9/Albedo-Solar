# ADR 0003: Fotos e assinaturas no Postgres (por enquanto)

**Data:** 2026-12-02 · **Status:** aceito (revisar quando o volume crescer)

## Contexto
A OS precisa de fotos antes/depois e da assinatura do cliente. São dados do cliente final: não podem ficar em URL pública. Armazenamento de objetos (Vercel Blob, S3, R2) exige conta e chave que o cliente ainda não configurou.

## Decisão
- O celular reduz a foto (lado maior 1280 px, JPEG) antes de enviar: cerca de 150–250 KB.
- O servidor aceita no máximo 600 KB por arquivo e só imagens (JPEG, PNG, WebP).
- Os bytes ficam na tabela `Arquivo` (com `empresaId`) e são servidos por `/api/arquivos/[id]`, que exige login e a mesma empresa.
- O acesso passa por `src/servicos/arquivos.ts`; trocar por armazenamento de objetos muda só esse módulo.

## Consequências
- Simples e privado; sem nova conta.
- O banco cresce (≈ 1 GB a cada 5 mil fotos). No plano gratuito do Neon (0,5 GB), migrar para armazenamento de objetos antes de ~2 mil fotos.
