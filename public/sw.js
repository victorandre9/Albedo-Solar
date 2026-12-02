// Service worker do app de campo (técnico e vendedor externo).
// - arquivos estáticos: cache primeiro (mudam de nome a cada versão);
// - páginas do app: rede primeiro, com a última versão guardada para abrir sem sinal.
const VERSAO = "albedo-v1";
const PAGINAS = ["/tecnico", "/vendedor"];

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VERSAO).map((k) => caches.delete(k)))).then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/")) return;

  if (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/marcas/")) {
    e.respondWith(
      caches.open(VERSAO).then((c) => c.match(req).then((r) => r || fetch(req).then((res) => (res.ok && c.put(req, res.clone()), res)))),
    );
    return;
  }

  const ehPagina = req.mode === "navigate" && PAGINAS.some((p) => url.pathname === p || url.pathname.startsWith(p + "/"));
  if (ehPagina) {
    e.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok && !res.redirected) caches.open(VERSAO).then((c) => c.put(req, res.clone()));
          return res;
        })
        .catch(() => caches.match(req).then((r) => r || caches.match(url.pathname.startsWith("/tecnico") ? "/tecnico" : "/vendedor"))),
    );
  }
});
