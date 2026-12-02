@AGENTS.md

# Albedo: regras do projeto

- Leia `docs/PLANO.md` antes de cada fase. Uma fase por vez, só com aprovação do usuário.
- Posicionamento fixo: complemento ao sistema fiscal do cliente. Nada de NF-e, NFS-e, XML fiscal, impostos ou SPED.
- Multiempresa: todo dado de negócio tem `empresaId`; toda consulta filtra por empresa.
- Cores só via tokens do tema (`src/lib/tema`). Contraste AA, alvos ≥ 44 px.
- Prazos e validades técnicas sempre configuráveis por empresa.
- Dados de exemplo marcados como exemplo. Nenhum segredo no código.
- Fluxo: planejar, TDD, `npm test && npm run lint && npm run typecheck && npm run build`, revisão de código e de segurança, depois commit.
