import { describe, expect, it } from "vitest";
import { numero, simNao, textoCru, valoresDe, lista, texto } from "./formdata";

function fd(pares: [string, string][]) {
  const f = new FormData();
  for (const [k, v] of pares) f.append(k, v);
  return f;
}

describe("formdata", () => {
  it("numero: ponto é decimal (input type=number), vírgula também", () => {
    expect(numero(fd([["n", "1.5"]]), "n")).toBe(1.5);
    expect(numero(fd([["n", "2,5"]]), "n")).toBe(2.5);
    expect(numero(fd([["n", "abc"]]), "n")).toBeNaN();
    expect(numero(fd([]), "n")).toBeUndefined();
  });
  it("simNao exige valor explícito", () => {
    expect(simNao(fd([["a", "sim"]]), "a")).toBe(true);
    expect(simNao(fd([["a", "nao"]]), "a")).toBe(false);
    expect(simNao(fd([]), "a")).toBeUndefined();
    expect(simNao(fd([["a", "x"]]), "a")).toBeUndefined();
  });
  it("textoCru distingue vazio de ausente", () => {
    expect(textoCru(fd([["t", ""]]), "t")).toBe("");
    expect(textoCru(fd([]), "t")).toBeUndefined();
    expect(texto(fd([["t", "  "]]), "t")).toBeUndefined();
  });
  it("valoresDe ecoa campos sem senha e mantém listas", () => {
    const v = valoresDe(fd([["nome", "Ana"], ["senha", "x"], ["novaSenha", "y"], ["perfis", "DONO"], ["perfis", "TECNICO"]]));
    expect(v).toEqual({ nome: "Ana", perfis: ["DONO", "TECNICO"] });
    expect(lista(fd([["p", "a"], ["p", ""]]), "p")).toEqual(["a"]);
  });
});

it("numero recusa notação hexadecimal e científica", () => {
  const f = new FormData();
  f.append("a", "0x10");
  f.append("b", "1e3");
  expect(numero(f, "a")).toBeNaN();
  expect(numero(f, "b")).toBeNaN();
});
