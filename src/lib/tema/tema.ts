import { passaAA, validarCor } from "./contraste";

/**
 * Tema white-label por empresa. Cada empresa cliente do Albedo traz a própria
 * marca; o sistema só lê estes tokens. Nunca use cor fixa em componente.
 */
export type CoresBase = {
  /** Cor da marca: menu ativo, barras, ícones, indicadores. */
  primaria: string;
  /** Versão escura da marca para texto e títulos (AA sobre branco). */
  primariaTexto: string;
  primariaSuave: string;
  /** Destaque (ex.: amarelo). Só como fundo com texto escuro, nunca texto sobre branco. */
  destaque: string;
  destaqueTexto: string;
  destaqueSuave: string;
  secundaria: string;
  secundariaTexto: string;
  secundariaSuave: string;
  perigo: string;
  perigoSuave: string;
  fundo: string;
  superficie: string;
  texto: string;
  textoSuave: string;
  borda: string;
  bordaForte: string;
};

export type Cores = CoresBase & {
  /** Fundo de botão com texto branco. Derivado: primária se passar AA, senão primariaTexto. */
  acao: string;
  textoSobreAcao: string;
};

/**
 * Gradientes que dão o efeito 3D da marca (variação de tons no mesmo desenho).
 * Cada lista vai do tom mais claro ao mais escuro. Todas as paradas são
 * validadas contra o texto que fica por cima.
 */
export type Gradientes = {
  /** Fundo de botão com texto branco. */
  acao: string[];
  /** Decorativo (barras, indicador do menu, anel). Sem texto por cima. */
  marca: string[];
  /** Destaque cheio com texto escuro. */
  destaque: string[];
  /** Cartões suaves com texto normal. */
  primariaSuave: string[];
  destaqueSuave: string[];
  /**
   * Nome da marca (o "Sol" de GreenSol), do tom claro ao escuro. Logotipo: fica fora
   * da regra de contraste (WCAG 1.4.3). Sem ele, usa o degradê de destaque.
   */
  sol?: string[];
};

export type Marca = {
  nome: string;
  partes: [string, string];
  sigla: string;
  /** Logo completa (símbolo + nome). */
  logo: string;
  icones: { tamanho: number; src: string }[];
  favicon: string;
  iconeApple: string;
};

/** Dois visuais do app: clássico (chapado, verde profundo) e moderno (Light Glass). */
export type Estilo = "classico" | "moderno";
export const ESTILOS: readonly Estilo[] = ["classico", "moderno"];
/** Empresa que não escolheu abre no moderno. */
export const ESTILO_PADRAO: Estilo = "moderno";

export type Paleta = { cores: CoresBase; gradientes: Gradientes };

export type TemaBase = {
  empresa: string;
  marca: Marca;
  /** Paleta do visual clássico. */
  cores: CoresBase;
  gradientes: Gradientes;
  /** Visual padrão da empresa (cada pessoa pode trocar o seu). */
  estilo?: Estilo;
  /** Paleta do visual moderno. Sem ela, o moderno usa as cores do clássico. */
  moderno?: Paleta;
};

type PaletaPronta = { cores: Cores; gradientes: Gradientes };

/** `cores`/`gradientes` são os do clássico; `variantes` traz os dois visuais já validados. */
export type Tema = Omit<TemaBase, "cores" | "estilo" | "moderno"> & {
  cores: Cores;
  estilo: Estilo;
  variantes: Record<Estilo, PaletaPronta>;
  base: TemaBase;
};

const BRANCO = "#FFFFFF";

export function paresDeTexto(tema: PaletaPronta) {
  const c = tema.cores;
  return [
    { nome: "texto/fundo", texto: c.texto, fundo: c.fundo },
    { nome: "texto/superficie", texto: c.texto, fundo: c.superficie },
    { nome: "textoSuave/fundo", texto: c.textoSuave, fundo: c.fundo },
    { nome: "textoSuave/superficie", texto: c.textoSuave, fundo: c.superficie },
    { nome: "primariaTexto/superficie", texto: c.primariaTexto, fundo: c.superficie },
    { nome: "primariaTexto/primariaSuave", texto: c.primariaTexto, fundo: c.primariaSuave },
    { nome: "destaqueTexto/destaqueSuave", texto: c.destaqueTexto, fundo: c.destaqueSuave },
    { nome: "texto/destaque", texto: c.texto, fundo: c.destaque },
    { nome: "secundariaTexto/secundariaSuave", texto: c.secundariaTexto, fundo: c.secundariaSuave },
    { nome: "secundaria/superficie", texto: c.secundaria, fundo: c.superficie },
    { nome: "perigo/perigoSuave", texto: c.perigo, fundo: c.perigoSuave },
    { nome: "primariaTexto/fundo", texto: c.primariaTexto, fundo: c.fundo },
    { nome: "destaqueTexto/superficie", texto: c.destaqueTexto, fundo: c.superficie },
    { nome: "secundariaTexto/superficie", texto: c.secundariaTexto, fundo: c.superficie },
    { nome: "perigo/superficie", texto: c.perigo, fundo: c.superficie },
    { nome: "textoSuave/destaqueSuave", texto: c.textoSuave, fundo: c.destaqueSuave },
    { nome: "textoSuave/primariaSuave", texto: c.textoSuave, fundo: c.primariaSuave },
    { nome: "textoSobreAcao/acao", texto: c.textoSobreAcao, fundo: c.acao },
    ...paradas("textoSobreAcao/grad-acao", [c.textoSobreAcao], tema.gradientes.acao),
    ...paradas("texto/grad-destaque", [c.texto], tema.gradientes.destaque),
    ...paradas("grad-primariaSuave", [c.texto, c.textoSuave, c.primariaTexto], tema.gradientes.primariaSuave),
    ...paradas("grad-destaqueSuave", [c.texto, c.textoSuave, c.destaqueTexto], tema.gradientes.destaqueSuave),
  ];
}

function paradas(nome: string, textos: string[], fundos: string[]) {
  return textos.flatMap((texto) => fundos.map((fundo, i) => ({ nome: `${nome}[${i}] ${texto}`, texto, fundo })));
}

function prepararPaleta(empresa: string, nome: string, p: Paleta): PaletaPronta {
  Object.values(p.cores).forEach(validarCor);
  Object.values(p.gradientes).flat().forEach(validarCor);
  const acao = passaAA(BRANCO, p.cores.primaria) ? p.cores.primaria : p.cores.primariaTexto;
  const gradientes = { ...p.gradientes, sol: p.gradientes.sol ?? p.gradientes.destaque };
  const pronta = { gradientes, cores: { ...p.cores, acao, textoSobreAcao: BRANCO } };
  const reprovados = paresDeTexto(pronta).filter((x) => !passaAA(x.texto, x.fundo));
  if (reprovados.length > 0) {
    throw new Error(
      `Tema "${empresa}" (${nome}) sem contraste AA em: ${reprovados.map((x) => x.nome).join(", ")}`,
    );
  }
  return pronta;
}

export function criarTema(base: TemaBase): Tema {
  const classico = prepararPaleta(base.empresa, "clássico", base);
  const moderno = base.moderno ? prepararPaleta(base.empresa, "moderno", base.moderno) : classico;
  return {
    empresa: base.empresa,
    marca: base.marca,
    ...classico,
    estilo: base.estilo ?? ESTILO_PADRAO,
    variantes: { classico, moderno },
    base,
  };
}

function kebab(nome: string): string {
  return nome.replace(/[A-Z]/g, (l) => `-${l.toLowerCase()}`);
}

export function temaParaVariaveisCss(tema: Tema, estilo: Estilo = "classico"): Record<string, string> {
  const p = tema.variantes[estilo];
  return Object.fromEntries([
    ...Object.entries(p.cores).map(([nome, valor]) => [`--cor-${kebab(nome)}`, valor]),
    ...Object.entries(p.gradientes).map(([nome, cores]) => [`--grad-${kebab(nome)}`, cores.join(", ")]),
  ]);
}

/**
 * Cliente piloto. Cores medidas na logo oficial (dez/2026):
 * verdes #9FE603 → #019506 → #045E03, amarelos #FFEF03 → #F9BD07 → #EAA202, azul #0050C0.
 */
export const TEMA_GREENSOL = criarTema({
  empresa: "GreenSol Soluções em Energia",
  marca: {
    nome: "GreenSol",
    partes: ["Green", "Sol"],
    sigla: "GS",
    logo: "/marcas/greensol/logo-desenho.webp",
    icones: [
      { tamanho: 192, src: "/marcas/greensol/icone-192.png" },
      { tamanho: 512, src: "/marcas/greensol/icone-512.png" },
    ],
    favicon: "/marcas/greensol/favicon-48.png",
    iconeApple: "/marcas/greensol/apple-icon.png",
  },
  // Identidade 2026: Verde Floresta, Verde Esmeralda, Amarelo Solar, Branco Mineral e Grafite Verde.
  // Sem gradientes: as listas repetem a cor (visual chapado, sem brilho).
  cores: {
    primaria: "#30885A",
    primariaTexto: "#103E2B",
    primariaSuave: "#E3EFE7",
    destaque: "#E9B949",
    destaqueTexto: "#6B4A00",
    destaqueSuave: "#FBF2DA",
    secundaria: "#0050C0",
    secundariaTexto: "#0040B0",
    secundariaSuave: "#E3ECF8",
    perigo: "#B42318",
    perigoSuave: "#FDECEA",
    fundo: "#F4F6F3",
    superficie: "#FFFFFF",
    texto: "#16271E",
    textoSuave: "#4F5E55",
    borda: "#E1E6E0",
    bordaForte: "#C9D2CA",
  },
  gradientes: {
    acao: ["#103E2B", "#103E2B"],
    marca: ["#30885A", "#30885A"],
    destaque: ["#E9B949", "#E9B949"],
    primariaSuave: ["#E3EFE7", "#E3EFE7"],
    destaqueSuave: ["#FBF2DA", "#FBF2DA"],
    sol: ["#FFD60A", "#F9BD07", "#EAA202"],
  },
  // GreenSol Light Glass: branco mineral, verde institucional, verde dos indicadores e amarelo solar.
  moderno: {
    cores: {
      primaria: "#58A832",
      primariaTexto: "#246B20",
      primariaSuave: "#EAF4E2",
      destaque: "#EAC52B",
      destaqueTexto: "#6B4A00",
      destaqueSuave: "#FBF6DF",
      secundaria: "#0050C0",
      secundariaTexto: "#0040B0",
      secundariaSuave: "#E3ECF8",
      perigo: "#B42318",
      perigoSuave: "#FDECEA",
      fundo: "#F8F9F6",
      superficie: "#FFFFFF",
      texto: "#142219",
      textoSuave: "#5C635C",
      borda: "#E0E5DD",
      bordaForte: "#C8D0C4",
    },
    gradientes: {
      acao: ["#2E7A28", "#246B20"],
      marca: ["#7BC043", "#58A832"],
      destaque: ["#F0D04A", "#EAC52B"],
      primariaSuave: ["#F2F8EC", "#EAF4E2"],
      destaqueSuave: ["#FDF9E9", "#FBF6DF"],
      sol: ["#FFD60A", "#F9BD07", "#EAA202"],
    },
  },
});
