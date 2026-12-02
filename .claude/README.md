# Kit de skills, agentes e comandos do Albedo

Origem: [everything-claude-code](https://github.com/affaan-m/everything-claude-code) (commit `4adeee6`, MIT, © Affaan Mustafa) e [awesome-claude-code-subagents](https://github.com/VoltAgent/awesome-claude-code-subagents) (commit `ed74d11`, MIT, © VoltAgent). Só arquivos Markdown; nenhum hook ou script instalado.

## Skills (`.claude/skills/`)

### Produto e planejamento
- **product-lens** — valida o "porquê" antes de construir; gera PRODUCT-BRIEF.md com go/no-go.
- **intent-driven-development** — transforma pedidos vagos em critérios de aceite verificáveis.
- **product-capability** — converte PRD/roadmap em plano de capacidade com restrições, interfaces e decisões abertas.
- **blueprint** — quebra um objetivo em plano de passos do tamanho de um PR, com grafo de dependências.
- **council** — "conselho" de quatro vozes para decisões ambíguas e trade-offs.
- **change-impact** — mapeia o impacto de uma mudança antes de fazê-la.
- **architecture-decision-records** — registra decisões de arquitetura como ADRs em `docs/adr/`.
- **search-first** — pesquisa libs, MCPs e código existente antes de escrever código novo.
- **plan-orchestrate** — lê um plano e gera o comando slash certo para cada passo.

### Design e interface
- **frontend-design-direction** — define direção visual forte para UI de produção (o checker JS foi removido; ver abaixo).
- **design-system** — extrai ou audita tokens de design (cores, tipografia, espaçamento).
- **make-interfaces-feel-better** — detalhes de acabamento: espaçamento, tipografia, sombras, áreas de clique.
- **accessibility** — acessibilidade WCAG 2.2 AA para web e mobile.
- **frontend-a11y** — padrões de acessibilidade em React/Next.js (ARIA, foco, formulários).
- **motion-foundations** — tokens de animação, springs, reduced-motion e SSR com motion/react.
- **motion-patterns** — animações prontas (modal, toast, stagger, transições de página).

### Frontend
- **react-patterns** — hooks, server/client components, Suspense, estado e composição em React 18/19.
- **react-performance** — 70+ regras de performance para React e Next.js.
- **nextjs-turbopack** — orientação para Next.js 16+ e Turbopack.
- **frontend-patterns** — padrões gerais de frontend React/Next.js.
- **typescript-patterns** — TypeScript estrito: tipos, narrowing, unions discriminadas, generics.

### Backend e dados
- **api-design** — design de APIs REST: recursos, status, paginação, erros, versionamento.
- **contract-first** — integra front/back via contrato único (OpenAPI, JSON Schema etc.).
- **backend-patterns** — arquitetura backend em Node.js, Express e rotas de API do Next.js.
- **error-handling** — erros tipados, error boundaries, retries e mensagens ao usuário.
- **prisma-patterns** — schema, queries, transações e armadilhas do Prisma.
- **postgres-patterns** — otimização, índices, schema e RLS em PostgreSQL.
- **database-migrations** — migrations seguras e reversíveis, zero-downtime.

### Segurança
- **security-review** — checklist de segurança para auth, input, segredos, endpoints e pagamentos.
- **safety-guard** — modo cuidadoso contra comandos destrutivos (só instruções, sem hook).

### Testes e qualidade
- **tdd-workflow** — TDD: teste falhando primeiro, depois verde e refatoração.
- **react-testing** — testes com React Testing Library, Vitest/Jest, MSW e axe.
- **e2e-testing** — testes E2E com Playwright e Page Objects.
- **browser-qa** — verificação de UI no navegador após deploy.
- **click-path-audit** — rastreia cada botão até o estado final para achar bugs de fluxo.
- **verification-loop** — verificação em seis fases (build, tipos, lint, testes, segurança, diff).
- **coding-standards** — convenções de código gerais (nomes, legibilidade, imutabilidade).
- **ai-regression-testing** — testes de regressão para pegar pontos cegos de código gerado por IA.

### Produção
- **production-audit** — auditoria local de prontidão para produção.
- **benchmark** — mede Core Web Vitals, latência de API e tempo de build; compara antes/depois.
- **deployment-patterns** — CI/CD, Docker, health checks e rollback.
- **canary-watch** — monitora URLs publicadas após deploy em busca de regressões.

### Fluxo de trabalho
- **orch-pipeline** — motor compartilhado das skills orch-*: pesquisa → plano → TDD → revisão → commit, com dois portões humanos.
- **orch-add-feature** — orquestra uma feature nova do início ao fim.
- **orch-change-feature** — orquestra mudança de comportamento de feature existente.
- **orch-fix-defect** — orquestra correção de bug com teste de regressão.
- **orch-refine-code** — orquestra refatoração sem mudar comportamento.
- **git-workflow** — branches, commits, merge vs rebase, conflitos.
- **conventional-commit-review** — revisa o staged e redige mensagem Conventional Commits.
- **documentation-lookup** — busca docs atualizadas via Context7 MCP.
- **codebase-onboarding** — gera guia de onboarding e CLAUDE.md inicial do projeto.

### Marketing
- **seo** — auditoria e melhorias de SEO para a landing page.

## Agentes (`.claude/agents/`)

- **planner** — planeja features e refatorações complexas.
- **architect** — decisões de arquitetura e escalabilidade.
- **code-architect** — projeta a arquitetura de uma feature seguindo padrões do código.
- **code-explorer** — mapeia como uma feature existente funciona.
- **code-reviewer** — revisão de qualidade, segurança e manutenção.
- **code-simplifier** — simplifica código recente sem mudar comportamento.
- **security-reviewer** — caça vulnerabilidades (segredos, injeção, SSRF etc.).
- **database-reviewer** — revisa SQL, schema e migrations PostgreSQL.
- **typescript-reviewer** — revisa TS/JS: tipos, async, segurança.
- **react-reviewer** — revisa React: hooks, render, server/client, a11y.
- **react-build-resolver** — conserta falhas de build React (Vite, Next.js etc.).
- **build-error-resolver** — conserta erros de build/tipo com diffs mínimos.
- **tdd-guide** — conduz TDD, testes antes do código.
- **e2e-runner** — cria e roda testes E2E.
- **performance-optimizer** — acha gargalos e reduz bundle.
- **refactor-cleaner** — remove código morto e duplicado.
- **silent-failure-hunter** — acha erros engolidos e fallbacks ruins.
- **pr-test-analyzer** — avalia a cobertura de testes de um PR.
- **type-design-analyzer** — analisa o design dos tipos.
- **commit-reviewer** — revisa o diff staged e redige a mensagem de commit.
- **doc-updater** — atualiza docs e codemaps.
- **docs-lookup** — consulta documentação de libs via Context7 MCP.
- **a11y-architect** — arquitetura de acessibilidade WCAG 2.2.
- **seo-specialist** — SEO técnico, meta tags, dados estruturados.
- **business-analyst** — levanta requisitos e analisa processos de negócio.
- **product-manager** — estratégia de produto, priorização e roadmap.
- **ux-researcher** — pesquisa com usuários e validação de design.
- **competitive-analyst** — análise de concorrentes e posicionamento.
- **market-researcher** — análise de mercado e dimensionamento de oportunidade.

## Comandos (`.claude/commands/`)

- **/plan** — reafirma requisitos, avalia riscos e cria plano; espera confirmação antes de codar.
- **/feature-dev** — desenvolvimento guiado de feature com foco em arquitetura.
- **/code-review** — revisão de mudanças locais ou de um PR.
- **/review-pr** — revisão de PR com vários agentes especializados.
- **/build-fix** — corrige erros de build/tipo incrementalmente.
- **/test-coverage** — analisa cobertura e gera testes faltantes.
- **/refactor-clean** — remove código morto com verificação a cada passo.
- **/react-review** — revisão React completa.
- **/react-test** — TDD para componentes React.
- **/react-build** — corrige falhas de build React.
- **/orch-add-feature** — dispara a skill orch-add-feature.
- **/orch-change-feature** — dispara a skill orch-change-feature.
- **/orch-fix-defect** — dispara a skill orch-fix-defect.
- **/orch-refine-code** — dispara a skill orch-refine-code.
- **/update-docs** — sincroniza docs com scripts, schemas e rotas.
- **/update-codemaps** — gera codemaps enxutos da arquitetura.
- **/checkpoint** — cria, verifica ou lista checkpoints do trabalho.

## Fora do kit

- **ui-canvas** (skill) — depende do CLI `ecc-ui-canvas` / `scripts/ui-canvas.js`.
- **/orch-review** (comando) — depende de `workflows/orch-review.workflow.js`.
- **frontend-design-direction/scripts/check-evidence.js** — script removido; a skill funciona sem ele, só não roda o checker de evidências.

## Observações

- Vários arquivos citam `rules/…` do ECC (não instalado) e outras skills/agentes do ECC como "veja também"; são referências opcionais.
- `docs-lookup` e `documentation-lookup` precisam do MCP Context7 configurado.
- `/code-review` e `/review-pr` usam `gh pr` (GitHub CLI autenticado).
