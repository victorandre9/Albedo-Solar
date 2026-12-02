import { expect, it } from "vitest";
import { criarLimitador } from "./limite";

it("bloqueia depois do máximo dentro da janela e libera depois", () => {
  const l = criarLimitador({ maximo: 2, janelaMs: 1000 });
  expect(l.permitir("a", 0)).toBe(true);
  expect(l.permitir("a", 10)).toBe(true);
  expect(l.permitir("a", 20)).toBe(false);
  expect(l.permitir("b", 20)).toBe(true);
  expect(l.permitir("a", 2000)).toBe(true);
});

it("limpar zera a contagem", () => {
  const l = criarLimitador({ maximo: 1, janelaMs: 1000 });
  l.permitir("a", 0);
  l.limpar("a");
  expect(l.permitir("a", 1)).toBe(true);
});
