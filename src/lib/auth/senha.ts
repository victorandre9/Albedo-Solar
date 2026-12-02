import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";

const N = 16384, R = 8, P = 1, TAM = 64;

function derivar(senha: string, sal: Buffer): Promise<Buffer> {
  return new Promise((ok, erro) =>
    scrypt(senha, sal, TAM, { N, r: R, p: P }, (e, chave) => (e ? erro(e) : ok(chave))),
  );
}

/** Formato: scrypt$N$r$p$sal(base64)$hash(base64). */
export async function gerarHashSenha(senha: string): Promise<string> {
  const sal = randomBytes(16);
  const hash = await derivar(senha, sal);
  return ["scrypt", N, R, P, sal.toString("base64"), hash.toString("base64")].join("$");
}

export async function conferirSenha(senha: string, armazenado: string): Promise<boolean> {
  const partes = armazenado.split("$");
  if (partes.length !== 6 || partes[0] !== "scrypt") return false;
  const sal = Buffer.from(partes[4], "base64");
  const esperado = Buffer.from(partes[5], "base64");
  const obtido = await derivar(senha, sal);
  return obtido.length === esperado.length && timingSafeEqual(obtido, esperado);
}

/** Hash fixo para gastar o mesmo tempo quando o e-mail não existe (evita descobrir e-mails pelo tempo). */
export const HASH_FALSO = "scrypt$16384$8$1$AAAAAAAAAAAAAAAAAAAAAA==$" + Buffer.alloc(64).toString("base64");
