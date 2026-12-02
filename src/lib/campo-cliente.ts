"use client";

/**
 * Fila de envio do app de campo. Toda ação vira um evento com id próprio:
 * tenta enviar na hora; sem sinal (ou erro do servidor), guarda no aparelho (IndexedDB)
 * e reenvia quando a conexão volta. O servidor ignora reenvios do mesmo id.
 */
export type EventoCampo = { id: string; tipo: string; osId: string; em?: string; dados?: unknown };
export type ResultadoEnvio = "enviado" | "na-fila" | { erro: string };

const BANCO = "albedo-campo";
const LOJA = "fila";

function abrir(): Promise<IDBDatabase> {
  return new Promise((ok, erro) => {
    const r = indexedDB.open(BANCO, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(LOJA, { keyPath: "id" });
    r.onsuccess = () => ok(r.result);
    r.onerror = () => erro(r.error);
  });
}

async function operar<T>(modo: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await abrir();
  return new Promise((ok, erro) => {
    const t = db.transaction(LOJA, modo);
    const req = fn(t.objectStore(LOJA));
    req.onsuccess = () => ok(req.result);
    req.onerror = () => erro(req.error);
  });
}

export const pendentes = () => operar<EventoCampo[]>("readonly", (s) => s.getAll() as IDBRequest<EventoCampo[]>);
const guardar = (e: EventoCampo) => operar("readwrite", (s) => s.put(e));
const remover = (id: string) => operar("readwrite", (s) => s.delete(id));

function avisar() {
  window.dispatchEvent(new Event("albedo-fila"));
}

async function postar(e: EventoCampo): Promise<ResultadoEnvio> {
  try {
    const r = await fetch("/api/campo", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(e), redirect: "manual" });
    // Sessão expirada: o proxy redireciona para o login. Guarda e reenvia depois de entrar de novo.
    if (r.type === "opaqueredirect" || r.status === 401) return "na-fila";
    if (r.ok) return "enviado";
    if (r.status === 422 || r.status === 404) return { erro: (await r.json().catch(() => ({}))).erro ?? "Recusado." };
    return "na-fila";
  } catch {
    return "na-fila";
  }
}

export async function enviarEvento(e: Omit<EventoCampo, "id"> & { id?: string }): Promise<ResultadoEnvio> {
  const ev = { ...e, id: e.id ?? crypto.randomUUID(), em: e.em ?? new Date().toISOString() } as EventoCampo;
  const r = navigator.onLine ? await postar(ev) : "na-fila";
  if (r === "na-fila") {
    await guardar(ev);
    avisar();
  }
  return r;
}

let sincronizando = false;

/** Reenvia o que ficou guardado, na ordem. Recusados saem da fila (o técnico já foi avisado na hora). */
export async function sincronizar(): Promise<number> {
  if (sincronizando || !navigator.onLine) return 0;
  sincronizando = true;
  let enviados = 0;
  try {
    const fila = (await pendentes()).sort((a, b) => (a.em ?? "").localeCompare(b.em ?? ""));
    for (const e of fila) {
      const r = await postar(e);
      if (r === "na-fila") break;
      await remover(e.id);
      enviados += 1;
    }
  } finally {
    sincronizando = false;
    avisar();
  }
  return enviados;
}

/** Reduz a foto no aparelho (lado maior 1280 px, JPEG) para enviar rápido com sinal fraco. */
export async function comprimirFoto(arquivo: File, lado = 1280, qualidade = 0.72): Promise<{ base64: string; mime: string }> {
  const img = await createImageBitmap(arquivo);
  const escala = Math.min(1, lado / Math.max(img.width, img.height));
  const c = document.createElement("canvas");
  c.width = Math.round(img.width * escala);
  c.height = Math.round(img.height * escala);
  c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
  const url = c.toDataURL("image/jpeg", qualidade);
  return { base64: url.split(",")[1], mime: "image/jpeg" };
}
