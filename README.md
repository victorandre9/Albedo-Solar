# Albedo

Gestão para empresas de serviços elétricos multisserviço, com a marca de cada cliente (white-label). Cliente piloto: GreenSol (BH Eletricista).

**Posicionamento:** o Albedo é um **complemento** ao sistema que o cliente já usa. Não emite nem recebe nota fiscal e não tem parte fiscal. O financeiro é gerencial (valores, custos, margem) e exporta para o sistema fiscal do cliente.

Plano completo do produto: [docs/PLANO.md](docs/PLANO.md).

## Fase atual: 0 (fundação)

| Rota | Tela |
|---|---|
| `/` | Índice do protótipo |
| `/painel` | Painel do dono: "Onde está o dinheiro" e "Decida hoje" |
| `/comercial` | Fila do vendedor interno |
| `/tecnico` | Hoje do técnico (celular) |
| `/vendedor` | Hoje do vendedor externo (celular) |

Demais módulos do menu mostram a fase prevista. Todos os dados são de exemplo.

## Rodar

```bash
npm install
npm run dev        # http://localhost:3000
npm test           # Vitest
npm run lint
npm run typecheck
npm run build
```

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

Ver [.env.example](.env.example). A Fase 0 não usa nenhuma; banco e autenticação entram na Fase 1.
