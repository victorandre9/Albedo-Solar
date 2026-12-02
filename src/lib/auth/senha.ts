import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";

/** Parâmetros atuais (OWASP: N=2^17, r=8, p=1). Hashes antigos são refeitos no login. */
const N = 131072, R = 8, P = 1, TAM = 64;

function derivar(senha: string, sal: Buffer, n: number, r: number, p: number): Promise<Buffer> {
  return new Promise((ok, erro) =>
    scrypt(senha, sal, TAM, { N: n, r, p, maxmem: 256 * n * r + 1024 * 1024 }, (e, chave) => (e ? erro(e) : ok(chave))),
  );
}

type Partes = { n: number; r: number; p: number; sal: Buffer; hash: Buffer };

function ler(armazenado: string): Partes | null {
  const partes = armazenado.split("$");
  if (partes.length !== 6 || partes[0] !== "scrypt") return null;
  const [n, r, p] = partes.slice(1, 4).map(Number);
  if (![n, r, p].every((v) => Number.isInteger(v) && v > 0) || n > 2 ** 20) return null;
  return { n, r, p, sal: Buffer.from(partes[4], "base64"), hash: Buffer.from(partes[5], "base64") };
}

/** Formato: scrypt$N$r$p$sal(base64)$hash(base64). */
export async function gerarHashSenha(senha: string): Promise<string> {
  const sal = randomBytes(16);
  const hash = await derivar(senha, sal, N, R, P);
  return ["scrypt", N, R, P, sal.toString("base64"), hash.toString("base64")].join("$");
}

export async function conferirSenha(senha: string, armazenado: string): Promise<boolean> {
  const h = ler(armazenado);
  if (!h) return false;
  const obtido = await derivar(senha, h.sal, h.n, h.r, h.p);
  return obtido.length === h.hash.length && timingSafeEqual(obtido, h.hash);
}

export function precisaRehash(armazenado: string): boolean {
  const h = ler(armazenado);
  return !h || h.n !== N || h.r !== R || h.p !== P;
}

/** Hash fixo para gastar o mesmo tempo quando o e-mail não existe (evita descobrir e-mails pelo tempo). */
export const HASH_FALSO = ["scrypt", N, R, P, Buffer.alloc(16).toString("base64"), Buffer.alloc(64).toString("base64")].join("$");
