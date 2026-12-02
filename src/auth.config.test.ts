import { expect, it } from "vitest";
import { rotaPublica } from "./auth.config";

it("rotas públicas por igualdade ou subcaminho, não por prefixo solto", () => {
  expect(rotaPublica("/entrar")).toBe(true);
  expect(rotaPublica("/api/auth/callback/credentials")).toBe(true);
  expect(rotaPublica("/entrar-x")).toBe(false);
  expect(rotaPublica("/api/authx")).toBe(false);
  expect(rotaPublica("/painel")).toBe(false);
});
