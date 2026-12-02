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

export type TemaBase = {
  empresa: string;
  marca: { nome: string; partes: [string, string]; sigla: string };
  cores: CoresBase;
};

export type Tema = Omit<TemaBase, "cores"> & { cores: Cores; base: TemaBase };

const BRANCO = "#FFFFFF";

export function paresDeTexto(tema: Tema) {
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
  ];
}

export function criarTema(base: TemaBase): Tema {
  Object.values(base.cores).forEach(validarCor);
  const acao = passaAA(BRANCO, base.cores.primaria) ? base.cores.primaria : base.cores.primariaTexto;
  const tema: Tema = {
    empresa: base.empresa,
    marca: base.marca,
    cores: { ...base.cores, acao, textoSobreAcao: BRANCO },
    base,
  };
  const reprovados = paresDeTexto(tema).filter((p) => !passaAA(p.texto, p.fundo));
  if (reprovados.length > 0) {
    throw new Error(
      `Tema "${base.empresa}" sem contraste AA em: ${reprovados.map((p) => p.nome).join(", ")}`,
    );
  }
  return tema;
}

function kebab(nome: string): string {
  return nome.replace(/[A-Z]/g, (l) => `-${l.toLowerCase()}`);
}

export function temaParaVariaveisCss(tema: Tema): Record<string, string> {
  return Object.fromEntries(
    Object.entries(tema.cores).map(([nome, valor]) => [`--cor-${kebab(nome)}`, valor]),
  );
}

/** Cliente piloto. Logo oficial ainda não recebida: a marca usa sigla como placeholder. */
export const TEMA_GREENSOL = criarTema({
  empresa: "GreenSol Soluções em Energia",
  marca: { nome: "GreenSol", partes: ["Green", "Sol"], sigla: "GS" },
  cores: {
    primaria: "#3E8E2F",
    primariaTexto: "#2A6B1F",
    primariaSuave: "#E6F1E1",
    destaque: "#F2B705",
    destaqueTexto: "#6B4F00",
    destaqueSuave: "#FDF3D2",
    secundaria: "#1D5FB8",
    secundariaTexto: "#1D4F99",
    secundariaSuave: "#E3ECF8",
    perigo: "#B42318",
    perigoSuave: "#FDECEA",
    fundo: "#F6F8F4",
    superficie: "#FFFFFF",
    texto: "#17211A",
    textoSuave: "#56635A",
    borda: "#DDE3DA",
    bordaForte: "#CFD8CB",
  },
});
