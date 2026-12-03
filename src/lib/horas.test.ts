import { describe, expect, it } from "vitest";
import { horas } from "./horas";

describe("horas", () => {
  it("formata minutos", () => {
    expect(horas(545)).toBe("9h05");
    expect(horas(0)).toBe("0h00");
    expect(horas(-3)).toBe("0h00");
  });
});
