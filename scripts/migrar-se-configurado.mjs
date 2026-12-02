// Usado no build da Vercel: aplica migrations e o seed só quando o banco estiver configurado.
import { execSync } from "node:child_process";

const rodar = (cmd) => execSync(cmd, { stdio: "inherit" });

if (!process.env.DATABASE_URL) {
  console.log("[albedo] DATABASE_URL ausente: pulando migrations (configure na Vercel).");
  process.exit(0);
}
rodar("npx prisma migrate deploy");
if (process.env.SEED_SENHA_PADRAO) {
  rodar("npx tsx prisma/seed.ts");
} else {
  console.log("[albedo] SEED_SENHA_PADRAO ausente: pulando seed.");
}
