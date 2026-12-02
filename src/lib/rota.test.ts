import { expect, it } from "vitest";
import { linkRota, enderecoTexto } from "./rota";

it("monta endereço e link de rota com paradas na ordem", () => {
  expect(enderecoTexto({ logradouro: "Rua A", numero: "10", bairro: "Sion", cidade: "Belo Horizonte", uf: "MG" })).toBe("Rua A, 10 - Sion, Belo Horizonte - MG");
  const url = new URL(linkRota(["Rua A, 10 - Sion, BH", "Av. B, 20 - Savassi, BH", "Rua C - Buritis, BH"])!);
  expect(url.hostname).toBe("www.google.com");
  expect(url.searchParams.get("destination")).toBe("Rua C - Buritis, BH");
  expect(url.searchParams.get("waypoints")).toBe("Rua A, 10 - Sion, BH|Av. B, 20 - Savassi, BH");
  expect(linkRota([])).toBeNull();
});
