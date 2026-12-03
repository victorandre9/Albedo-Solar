# Albedo · Plano do produto

> Fonte da verdade do produto. Toda fase começa lendo este arquivo.
> Referências: [Mapa de telas e indicadores](https://claude.ai/artifact/2etXDEMj755MU2x2JR9WsN) · [Telas de design, linha D](https://claude.ai/artifact/7jxrEdbWR6XNKCeGBTkyBA) · [Dossiê solar](https://claude.ai/artifact/Ndb39dsgE95RNrmUceEq3P) (só para a linha solar).

## 1. O que é

Plataforma SaaS de gestão para empresas de serviços elétricos multisserviço, entregue com a marca de cada cliente (white-label: logo, cores, nome e domínio).
Cliente piloto: **GreenSol Soluções em Energia** (marca BH Eletricista, Belo Horizonte). 9 anos, 300+ instalações, engenheiro com CREA e ART em todo projeto.

## 2. Posicionamento (regra fixa)

- O Albedo é sempre um **complemento** ao sistema que o cliente já usa.
- **Não** emite nem recebe nota fiscal. Sem NF-e, NFS-e, XML fiscal, impostos ou SPED.
- Financeiro é **gerencial**: valores, custos e margem para decisão.
- Dados exportáveis (planilha; depois integração) para o sistema fiscal do cliente.
- Em estoque, número da nota é só campo de referência.
- Cliente que quer sistema com parte fiscal não é o nosso perfil.

## 3. Linhas de serviço (8) e tipos de fluxo (6)

| Linha | Fluxo |
|---|---|
| Plantão 24h (promete chegar em 30 min) | Chamado |
| Residencial | Serviço curto |
| Comercial (inclui manutenção mensal de lojas) | Serviço curto · Contrato recorrente |
| Energia solar | Projeto |
| Carregador veicular (venda e instalação) | Venda de produto · Serviço curto |
| Projetos elétricos com ART | Projeto · Documento técnico |
| Laudos técnicos (termografia, NR-10, SPDA, aterramento, AVCB) | Documento técnico (recorrente) |
| Padrão CEMIG | Projeto (concessionária) |

Fluxos: **chamado, serviço curto, projeto, contrato recorrente, venda de produto, documento técnico**. Cada empresa ativa só as linhas que faz.

## 4. Perfis

Dono, gestor comercial, vendedor interno, vendedor externo, atendente, técnico, engenheiro, financeiro.

## 5. Força de vendas

- GreenSol: 3 vendedores internos (WhatsApp e telefone, no computador) e 5 externos (visitas, no celular).
- Interno: fila de leads, orçamentos, follow-up, carteiras que apoia.
- Externo: visitas do dia com rota e check-in, clientes, novo negócio, propostas, minha comissão.
- Cada cliente/negócio tem **dono da carteira** (recebe comissão) e zero ou mais **apoios**. Um interno pode apoiar vários externos.
- **Modo de carteira configurável por empresa** (ainda não confirmado com o cliente):
  1. carteiras separadas;
  2. externo é dono e interno apoia vários externos (**usado no protótipo**);
  3. carteira compartilhada com divisão de comissão em percentual.
- Permissões: externo vê só a própria carteira; interno vê as que apoia; gestor vê todas.
- Comissão: regra por perfil (interno/externo) e por linha; parcelas por marco (contrato, pagamento, conclusão); estorno em cancelamento; extrato para o vendedor.
- Distribuição de leads: rodízio, região ou linha de serviço; sem resposta em X minutos (configurável), passa para o próximo.

## 6. Diferenciais

Operação de campo que concorrentes não têm: frota com checklist de saída (item crítico bloqueia a saída), estoque no veículo, ferramentas e instrumentos com QR e calibração, ponto com horas extras, EPI e treinamentos NR-10/NR-35 com bloqueio de escala, patrimônio. Mais: escala de plantão com cronômetro de 30 min, processos em concessionária e órgãos (CEMIG, prefeitura, bombeiros), laudos com carteira de vencimentos (venda recorrente), controle de ART, checklists e indicadores configuráveis por empresa.

## 7. Os 15 indicadores do dono

| Indicador | Cálculo | Origem |
|---|---|---|
| Chegada no plantão | média (chegada − abertura) e % dentro de 30 min | Chamado, check-in |
| Resolvido na 1ª visita | OS sem 2ª visita ÷ total de OS | OS |
| Receita por linha | soma no período por linha | OS, projetos, contratos |
| Margem por linha e por obra | (receita − material − mão de obra − deslocamento) ÷ receita; frota e despesas gerais rateadas pela receita da linha | OS, estoque, ponto, frota |
| Produtividade por técnico | horas em OS ÷ horas pagas (plantão separado) | OS, ponto |
| Horas extras | horas além da jornada, em h e R$ | Ponto |
| Custo por km | (combustível + manutenção) ÷ km, por veículo | Frota |
| Veículo com manutenção cara | custo do veículo ÷ média da frota | Frota |
| Retrabalho | OS reabertas em até 30 dias ÷ OS concluídas | OS, garantia |
| Laudos vencendo | laudos de clientes vencendo em 30/60/90 dias, qtd e R$ | Laudos |
| Conversão de orçamento | aprovados ÷ enviados, por linha, origem e vendedor (internos e externos separados) | Orçamentos |
| Ticket médio | receita ÷ nº de OS ou projetos, por linha | OS, financeiro |
| Origem dos clientes | leads e vendas por canal e bairro | Atendimento, comercial |
| Dias parados em órgão externo | dias por etapa, separando CEMIG, prefeitura, bombeiros | Concessionária e órgãos |
| Equipe em dia com segurança | técnicos com NR-10, NR-35 e EPI válidos ÷ total | Pessoas |

## 8. Regras técnicas (a validar)

Toda validade e prazo é **configurável por empresa**, com padrão revisado pelo engenheiro do cliente.

| Item | Levantado | Situação |
|---|---|---|
| Prontuário NR-10 | obrigatório acima de 75 kW instalados | Fonte oficial (MTE) |
| Laudo SPDA | visual anual; completa a cada 1–3 anos; engenheiro + ART | Confirmar NBR 5419-3 |
| Termografia | citada como anual | Confirmar |
| AVCB MG | renovação no INFOSCIP; 3 ou 5 anos | Confirmar IT vigente |
| ART | obrigatória em obra/serviço de engenharia; ART múltipla p/ rotina | Fonte oficial |
| CEMIG ligação nova | até 75 kW só formulário; acima, ART de projeto + planta | Fonte gov.br MG |
| CEMIG microgeração | 24 h após protocolo para enviar; parecer tem validade | Cartilha CEMIG |
| NR-10/NR-35 equipe | reciclagem a cada 2 anos (citado) | Validar com téc. segurança |
| Ponto | Portaria 671/2021 | Validar com contador |

**Ponto eletrônico** começa como controle gerencial, não ponto oficial, até validação com contador.

## 9. Linha solar (do dossiê)

- Venda: lead → conta de luz → visita → proposta → financiamento → contrato → homologação → instalação → vistoria/troca de medidor → pós-venda.
- Proposta precisa aplicar o **Fio B do ano** (Lei 14.300: 60% em 2026, 75% em 2027, 90% em 2028). Valores configuráveis.
- Sugestão de comissão solar: 30% contrato, 40% pagamento/financiamento, 30% troca do medidor; estorno em cancelamento. Configurável.
- Números de mercado do dossiê marcados "não confirmado" não viram promessa ao cliente.

## 10. Design (linha D)

- Fundo claro, menu lateral no computador, barra inferior no celular.
- Painel do dono "Onde está o dinheiro" com "Decida hoje".
- Tema por empresa em tokens (`src/lib/tema/tema.ts`). Cores da GreenSol **medidas na logo oficial** (dez/2026):
  - verdes `#9FE603` (lima) → `#019506` → `#045E03` (texto); amarelos `#FFEF03` → `#F9BD07` → `#EAA202`; azul `#0050C0`.
  - Amarelo só como fundo com texto escuro, nunca texto sobre branco.
- **Efeito 3D da marca**: gradientes por empresa (`gradientes` no tema → `--grad-*`) com brilho em cima e sombra embaixo. Utilitários: `fundo-acao` (botões), `fundo-marca` (barras e indicadores), `fundo-destaque`, `fundo-primaria-suave`, `fundo-destaque-suave`, `relevo` (cartões), `texto-marca`/`texto-sol` (nome da marca).
- **Contraste AA validado em cada parada dos gradientes**: tema que reprova é recusado. Branco sobre o verde médio `#019506` dá 3,96:1, então o botão usa o gradiente `#16800A` → `#045E03` (mínimo 5,09:1). O nome da marca em gradiente é logotipo e fica isento (WCAG 1.4.3).
- Fontes: Archivo (títulos), Inter (texto). Botões ≥ 44 px. Celular pensado para sol e sinal fraco.
- Logo oficial em `public/marcas/greensol/` (logo, ícones PWA 192/512 px, Apple 180 px, favicon), apontados pelo tema. Na Fase 1 os arquivos de marca passam a vir do cadastro da empresa.
- Menu computador: Painel, Atendimento 24h, Comercial, Ordens de serviço, Projetos e obras, Concessionária e órgãos, Laudos e ART, Contratos, Clientes e imóveis, Estoque e produtos, Frota, Ferramentas, Pessoas (ponto, EPI, NR), Patrimônio, Financeiro gerencial, Configurações.
- Celular técnico: Hoje, Chamado, Ponto, Veículo, Mais.
- Celular vendedor externo: Hoje, Clientes, Novo negócio, Propostas, Minha comissão.

## 11. Stack

Next.js (App Router, Cache Components) + TypeScript + Tailwind v4 + Prisma + PostgreSQL (Neon ou Vercel Postgres) + Auth.js. Multiempresa com isolamento por empresa desde o primeiro modelo (toda tabela de negócio com `empresaId`; consultas sempre filtradas). App de celular como PWA, preparado para offline. Testes: Vitest + Testing Library.

## 12. Regras de trabalho

- Nada copiado de concorrentes (Groner, SolarMarket, SolarZ, Auvo, Field Control e outros).
- Dados de exemplo sempre marcados como exemplo.
- Nenhum segredo no código.
- Planejar antes de codar, TDD, revisão de código e de segurança antes de cada commit (skills e agentes em `.claude/`).

## 13. Fases

| Fase | Escopo | Situação |
|---|---|---|
| 0 | Fundação: projeto, tema, layouts, 4 telas de exemplo | **Feita** |
| 1 | Modelo de dados, auth multiempresa, perfis, linhas de serviço | **Feita** |
| 2 | Clientes e imóveis + catálogo de serviços e produtos | **Feita** |
| 3 | Comercial completo + app do vendedor externo | **Feita** |
| 4 | Atendimento 24h: chamado, fila com cronômetro, despacho, escala | **Feita** |
| 5 | Ordens de serviço e app do técnico (fotos, materiais, assinatura, garantia); offline | **Feita** |
| 6 | Operação de campo: frota, estoque no veículo, ferramentas, ponto, EPI, NR | **Feita** (ponto gerencial; escala exige treinamento só se a empresa marcar) |
| 7 | Projetos e obras + concessionária e órgãos | **Feita** |
| 8 | Laudos e ART com carteira de vencimentos | **Feita** (registro da ART continua no site do CREA; aqui é controle) |
| 9 | Contratos, financeiro gerencial com exportação, 15 indicadores | **Feita** (OS de contrato criadas ao abrir Contratos/OS; exportação CSV) |

Cada fase: uma por vez, com aprovação, testes e revisão.

## 14. Confirmar com o cliente

- Nº de técnicos, veículos e plantonistas; como é a escala hoje.
- Sistema fiscal/financeiro usado e formato de exportação (planilha ou integração).
- Ponto do Albedo: oficial ou gerencial.
- Laudos e serviços que mais vendem (priorizar checklists).
- Cliente final acompanha técnico a caminho e recebe laudo por link?
- Modo de carteira e regras de comissão.
- Logo oficial em vetor (a recebida é imagem; serve para tela, mas vetor é melhor para PDF de laudos e propostas).
