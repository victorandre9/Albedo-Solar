import { expect, it } from "vitest";
import { conferirSenha, precisaRehash, gerarHashSenha } from "./senha";
import { scryptSync, randomBytes } from "node:crypto";

it("confere hash antigo com N menor (parâmetros lidos do próprio hash) e pede rehash", async () => {
  const sal = randomBytes(16);
  const h = scryptSync("antiga-senha-1", sal, 64, { N: 16384, r: 8, p: 1 });
  const antigo = ["scrypt", 16384, 8, 1, sal.toString("base64"), h.toString("base64")].join("$");
  expect(await conferirSenha("antiga-senha-1", antigo)).toBe(true);
  expect(precisaRehash(antigo)).toBe(true);
  expect(precisaRehash(await gerarHashSenha("nova-senha-123"))).toBe(false);
});
