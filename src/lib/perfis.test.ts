import { expect, it } from "vitest";
import { Perfil as PerfilBanco } from "@/generated/prisma/enums";
import { PERFIS } from "./perfis";

it("lista de perfis bate com o enum do banco", () => {
  expect([...PERFIS].sort()).toEqual(Object.values(PerfilBanco).sort());
});
