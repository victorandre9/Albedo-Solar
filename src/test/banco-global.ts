import { execSync } from "node:child_process";
import { config } from "dotenv";

/** Aplica as migrations no banco de teste (não destrutivo; os testes limpam os dados). */
export default function setup() {
  const env = config({ path: ".env.test", override: true }).parsed ?? {};
  if (!env.DATABASE_URL?.includes("test") || (env.DATABASE_URL_UNPOOLED && !env.DATABASE_URL_UNPOOLED.includes("test"))) {
    throw new Error("Banco de teste precisa ter 'test' no nome (proteção contra apagar outro banco).");
  }
  execSync("npx prisma migrate deploy", { stdio: "pipe", env: { ...process.env, ...env } });
}
