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
