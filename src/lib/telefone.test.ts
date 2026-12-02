import { expect, it } from "vitest";
import { digitosTelefone, formatarTelefone, linkWhatsapp } from "./telefone";

it("normaliza, formata e monta link sem duplicar 55", () => {
  expect(digitosTelefone("+55 (31) 99999-0000")).toBe("31999990000");
  expect(formatarTelefone("31999990000")).toBe("(31) 99999-0000");
  expect(formatarTelefone("3133331111")).toBe("(31) 3333-1111");
  expect(linkWhatsapp("55 31 99999 0000")).toBe("https://wa.me/5531999990000");
  expect(linkWhatsapp("123")).toBeNull();
});
