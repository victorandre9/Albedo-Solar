# ADR 0001: Cache Components desligado

**Data:** 2026-12-02 · **Status:** aceito

## Contexto
O Next.js 16 gerado pelo `create-next-app` vem com `cacheComponents` e `partialPrefetching` ligados. Com eles, toda leitura de sessão (cookies) precisa ficar dentro de `<Suspense>` e cada rota é validada para ter um "static shell".

## Decisão
Desligar `cacheComponents` e `partialPrefetching`. Quase todas as telas do Albedo dependem do usuário logado e da empresa dele (multiempresa, perfis, tema por empresa), então quase nada seria estático.

## Consequências
- Rotas que leem sessão são renderizadas por requisição (modelo de cache anterior do Next).
- Menos código de `Suspense` e menos armadilhas de build.
- Se surgir página pública pesada (ex.: link de laudo para o cliente final), avaliar religar por rota.
