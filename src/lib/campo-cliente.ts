"use client";

/**
 * Fila de envio do app de campo. Toda ação vira um evento com id próprio:
 * tenta enviar na hora; sem sinal (ou erro do servidor), guarda no aparelho (IndexedDB)
 * e reenvia quando a conexão volta. O servidor ignora reenvios do mesmo id.
 * Cada evento guarda o usuário: no mesmo aparelho, um técnico nunca envia o do outro.
 * Recusados vão para uma lista própria, com o motivo, para o técnico ver.
 */
export type EventoCampo = { id: string; tipo: string; osId: string; em?: string; dados?: unknown; usuarioId: string; tentativas?: number };
export type Recusado = EventoCampo & { motivo: string; recusadoEm: string };
export type ResultadoEnvio = "enviado" | "na-fila" | { erro: string };

const BANCO = "albedo-campo";
const FILA = "fila";
const RECUSADOS = "recusados";
const MAX_TENTATIVAS = 6;

function abrir(): Promise<IDBDatabase> {
  return new Promise((ok, erro) => {
    const r = indexedDB.open(BANCO, 2);
    r.onupgradeneeded = () => {
      if (!r.result.objectStoreNames.contains(FILA)) r.result.createObjectStore(FILA, { keyPath: "id" });
      if (!r.result.objectStoreNames.contains(RECUSADOS)) r.result.createObjectStore(RECUSADOS, { keyPath: "id" });
    };
    r.onsuccess = () => ok(r.result);
    r.onerror = () => erro(r.error);
  });
}

async function operar<T>(loja: string, modo: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await abrir();
  return new Promise((ok, erro) => {
    const t = db.transaction(loja, modo);
    const req = fn(t.objectStore(loja));
    req.onsuccess = () => ok(req.result);
    req.onerror = () => erro(req.error);
  });
}

export const pendentes = async (usuarioId?: string) =>
  (await operar<EventoCampo[]>(FILA, "readonly", (s) => s.getAll() as IDBRequest<EventoCampo[]>)).filter((e) => !usuarioId || e.usuarioId === usuarioId);
export const recusados = async (usuarioId?: string) =>
  (await operar<Recusado[]>(RECUSADOS, "readonly", (s) => s.getAll() as IDBRequest<Recusado[]>)).filter((e) => !usuarioId || e.usuarioId === usuarioId);
const guardar = (e: EventoCampo) => operar(FILA, "readwrite", (s) => s.put(e));
const remover = (id: string) => operar(FILA, "readwrite", (s) => s.delete(id));
const recusar = (e: EventoCampo, motivo: string) => operar(RECUSADOS, "readwrite", (s) => s.put({ ...e, motivo, recusadoEm: new Date().toISOString() }));
export const dispensarRecusado = (id: string) => operar(RECUSADOS, "readwrite", (s) => s.delete(id)).then(avisar);

function avisar() {
  window.dispatchEvent(new Event("albedo-fila"));
}

type Resposta = "enviado" | "tentar-depois" | { erro: string };

async function postar(e: EventoCampo): Promise<Resposta> {
  try {
    const { usuarioId: _u, tentativas: _t, ...corpo } = e;
    void _u;
    void _t;
    const r = await fetch("/api/campo", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corpo), redirect: "manual" });
    // Sessão expirada: o proxy redireciona para o login. Guarda e reenvia depois de entrar de novo.
    if (r.type === "opaqueredirect" || r.status === 401) return "tentar-depois";
    if (r.ok) return "enviado";
    if (r.status === 422 || r.status === 404 || r.status === 413 || r.status === 400 || r.status === 403) {
      return { erro: (await r.json().catch(() => ({}))).erro ?? `Recusado (${r.status}).` };
    }
    return "tentar-depois";
  } catch {
    return "tentar-depois";
  }
}

export async function enviarEvento(e: Omit<EventoCampo, "id"> & { id?: string }): Promise<ResultadoEnvio> {
  const ev = { ...e, id: e.id ?? crypto.randomUUID(), em: e.em ?? new Date().toISOString(), tentativas: 0 } as EventoCampo;
  const r = navigator.onLine ? await postar(ev) : "tentar-depois";
  if (r === "tentar-depois") {
    await guardar(ev);
    avisar();
    return "na-fila";
  }
  return r;
}

let sincronizando = false;

/** Reenvia, na ordem, o que o usuário atual deixou guardado. Recusados (ou que falharam demais) vão para a lista de recusados. */
export async function sincronizar(usuarioId: string): Promise<number> {
  if (sincronizando || !navigator.onLine) return 0;
  sincronizando = true;
  let enviados = 0;
  try {
    const fila = (await pendentes(usuarioId)).sort((a, b) => (a.em ?? "").localeCompare(b.em ?? ""));
    for (const e of fila) {
      const r = await postar(e);
      if (r === "tentar-depois") {
        const tentativas = (e.tentativas ?? 0) + 1;
        if (tentativas >= MAX_TENTATIVAS) {
          await recusar(e, "Não foi possível enviar depois de várias tentativas.");
          await remover(e.id);
          continue;
        }
        await guardar({ ...e, tentativas });
        break;
      }
      if (typeof r === "object") await recusar(e, r.erro);
      else enviados += 1;
      await remover(e.id);
    }
  } finally {
    sincronizando = false;
    avisar();
  }
  return enviados;
}

/** Ao sair: apaga as páginas guardadas pelo service worker (dados do cliente) neste aparelho. */
export async function limparCacheDoApp() {
  if ("caches" in window) {
    const ks = await caches.keys();
    await Promise.all(ks.filter((k) => k.startsWith("albedo-")).map((k) => caches.delete(k)));
  }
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
