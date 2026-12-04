# Design System Albedo

Padrões visuais únicos para todas as telas. Cores **só por tokens do tema** (`src/lib/tema`); nenhum componente usa cor fixa.

## Identidade GreenSol (2026)

| Token | Cor | Uso |
|---|---|---|
| `primariaTexto` (Verde Floresta) | #103E2B | Botões, cartão principal, item ativo, títulos em verde. Texto branco por cima (12:1). |
| `primaria` (Verde Esmeralda) | #30885A | Barras, ícones, gráficos. **Não usar como fundo de texto branco** (4,38:1, abaixo do AA). |
| `destaque` (Amarelo Solar) | #E9B949 | Barras de atenção e fundos com texto Grafite (8,6:1). Nunca texto amarelo sobre branco. |
| `fundo` (Branco Mineral) | #F4F6F3 | Fundo da página. |
| `texto` (Grafite Verde) | #16271E | Texto principal. |

Fontes: **Manrope** (títulos e números grandes) e **Inter** (texto). Ícones: **Lucide**, traço 1,8.

## Regras

- Superfícies chapadas: borda fina (`border-borda`) e sombra mínima (`relevo`). Sem gradientes.
- Cantos: cartão `rounded-2xl` (16px), controles `rounded-xl` (12px).
- Alvos de toque ≥ 44px (`min-h-11` / `size-11`).
- Número que muda de período anima (`NumeroAnimado`); quem pede menos movimento vê direto.
- Comparativo só com dado real do período anterior (`resumoComparavel` + `periodoAnterior`); sem base, nada aparece.
- No celular, tabelas viram lista (sem rolagem lateral).

## Componentes (`src/components/ds`)

| Componente | Para quê |
|---|---|
| `Segmentado` | Abas de seção (Gestão / Indicadores / Metas) e atalhos de período. |
| `BotaoIcone` | Ação só com ícone; nome em `aria-label` e dica. |
| `CartaoDestaque` | Número principal da tela, fundo verde profundo. |
| `CartaoKpi` | Indicador do grid, clicável para o detalhe, com barra e variação opcionais. |
| `ChipVariacao` | Variação com sinal e seta (não só cor). |
| `BarraProgresso`, `BarrasHorizontais` | Gráficos simples de progresso e comparação. |
| `Painel`, `TituloSecao`, `LinkVer` | Caixas de seção e links "ver mais". |

Os utilitários antigos (`relevo`, `vidro*`, `fundo-*`) seguem valendo e já usam este visual (ver `src/app/globals.css`).
Tela de referência: **Indicadores do período** (`/painel`).

## Dois visuais: clássico e moderno (GreenSol Light Glass)

O app tem dois visuais com as mesmas telas, dados, links e permissões. Só muda a aparência.

- **Quem escolhe:** o dono define o padrão da empresa em Configurações › Aparência (fica no campo `estilo` do tema da empresa, sem mudança de banco). Cada pessoa pode trocar o seu no menu do perfil (computador) ou no fim das telas do app (técnico e vendedor). A escolha fica no aparelho (cookie `albedo-estilo`). Sem escolha, vale o padrão da empresa; empresa sem escolha abre no **moderno**.
- **Como funciona:** o `<html>` recebe `data-estilo="classico|moderno"`. As cores vêm da paleta do visual (`tema.variantes[estilo]`, ambas validadas em AA). O seed mantém o visual que o dono escolheu.
- **No código:** use as variantes `moderno:` e `classico:` só para forma (raio, vidro, posição). Telas com composição diferente recebem `estilo` (ex.: `PainelDono`).

### Paleta moderna (GreenSol)

| Token | Valor | Uso |
|---|---|---|
| fundo | #F8F9F6 | Fundo off-white, com leve verde e amarelo nos cantos |
| superficie | #FFFFFF | Cartões |
| primaria | #58A832 | Verde dos indicadores: anéis, barras, traço de seção (decorativo; não leva texto branco) |
| primariaTexto / acao | #246B20 | Verde institucional: texto verde, botões |
| primariaSuave | #EAF4E2 | Caixa de ícone |
| seleção | primária 20% sobre branco | Aba e item de menu ativos (`fundo-selecao`) |
| destaque | #EAC52B | Amarelo institucional (anel de conversão, avisos) |
| texto / textoSuave | #142219 / #5C635C | Texto (AA no fundo e nos suaves) |
| borda | #E0E5DD | Bordas finas |

### Peças do moderno

- `vidro-flutuante`: vidro claro (82% + blur 18px + saturação 150%), borda fina, sombra difusa. Sem suporte a `backdrop-filter`, fica branco sólido. Uso: menu inferior, cabeçalho, segmentado, seletor de período, botões flutuantes.
- `vidro-denso`: menus suspensos (perfil, período) ficam sólidos, porque vidro dentro de vidro não desfoca.
- `fundo-selecao`: item ativo.
- `AnelProgresso`: anel SVG com o valor real (sem dado: "—"). A cor vem do tom da regra da tela.
- `CartaoReceita`: cartão principal claro (filete verde, ícone, valor, margem e anel).
- `CartaoKpi`: no moderno vira linha (ícone, separador, texto e anel); no clássico, coluna com barra.
- `CabecalhoSecao`: título de seção com traço verde.
- `SeletorPeriodo`: menu suspenso com calendário (`<details>`, funciona sem JS).
- `MenuLateral` moderno: cabeçalho de vidro (marca, "Inteligência operacional", menu e perfil). No celular, menu inferior flutuante Início + até dois atalhos do perfil (`abasEscritorio`) + Mais. No computador, lateral clara.
- `BarraInferior` moderno: cápsula de vidro flutuante, fixa no rodapé. O conteúdo ganha espaço no fim.
- Raios no moderno: controle 14px, cartão 20px, menus flutuantes 28px. Toque com leve afundada (98%). Tudo respeita `prefers-reduced-motion`.

### Peças compartilhadas (valem nas telas antigas também)

- `Indicador`: aceita `icone` e `progresso` (0 a 1, número real). No moderno vira linha com ícone, separador e anel. Ele se ajusta à própria largura (`@container`): estreito, sem ícone; mais estreito, sem anel. O tom vira borda (o cartão fica branco).
- `AbasSecao`: abas de seção (Comercial, Atendimento, Configurações, Estoque, Frota, Ferramentas, Patrimônio, Pessoas, Laudos). No moderno, faixa de vidro que rola de lado.
- `CabecalhoPagina`: no moderno, o sobretítulo vira etiqueta verde em maiúsculas.
- Perfil no topo (celular, nos dois visuais): botão com as iniciais abre nome, papel, "Visual do app" (Moderno | Clássico) e "Trocar usuário". O mesmo bloco fica no fim do menu.
