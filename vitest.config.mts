import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";

const alias = {
  "@": fileURLToPath(new URL("./src", import.meta.url)),
  // Nos testes, "server-only" não bloqueia import.
  "server-only": fileURLToPath(new URL("./src/test/server-only-vazio.ts", import.meta.url)),
};

export default defineConfig({
  plugins: [react()],
  resolve: { alias },
  test: {
    projects: [
      {
        extends: true,
        test: {
          name: "unidade",
          environment: "jsdom",
          setupFiles: ["./src/test/setup.ts"],
          include: ["src/**/*.test.{ts,tsx}"],
          exclude: ["src/**/*.int.test.ts"],
          css: false,
        },
      },
      {
        extends: true,
        test: {
          name: "integracao",
          environment: "node",
          include: ["src/**/*.int.test.ts"],
          globalSetup: ["./src/test/banco-global.ts"],
          setupFiles: ["./src/test/banco-setup.ts"],
          fileParallelism: false,
          // cada cenário cria empresa e usuários com hash de senha: passa de 5 s em máquina lenta
          testTimeout: 20_000,
        },
      },
    ],
  },
});
