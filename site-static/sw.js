// Dá Conta: funciona offline. Páginas: rede primeiro; sem internet, usa a última cópia salva daquela página.
// Os arquivos com hash do app (JS, CSS, fonte, imagens e sons) entram no precache:
// o finish-site.mjs troca o marcador abaixo pela lista gerada no build.
const CACHE = "nyvo-v61";
const APP_ROUTES = ["finance", "notes", "habits", "tasks", "settings", "onboarding", "login", "reminders", "support", "plans", "insights", "more", "planilha", "ferramentas", "oauth/callback"];
const APP_ASSETS = /*__APP_ASSETS__*/[];
const SHELL = ["./", "./app/", ...APP_ROUTES.map((r) => `./app/${r}/`), ...APP_ASSETS, "./manifest.webmanifest", "./icon-192.png", "./icon-512.png", "./privacidade.html"];
self.addEventListener("install", (event) => {
  // Um arquivo faltando não pode travar a atualização inteira.
  event.waitUntil(caches.open(CACHE)
    .then((cache) => Promise.allSettled(SHELL.map((url) => cache.add(url))))
    .then(() => self.skipWaiting()));
});
self.addEventListener("message", (event) => {
  if (event.data === "SKIP_WAITING") self.skipWaiting();
});
self.addEventListener("activate", (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", (event) => {
  const req = event.request;
  const url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== self.location.origin || url.pathname.endsWith(".mp4")) return;
  if (req.mode === "navigate") {
    // Rota do app: guarda/usa a cópia daquela rota; sem cópia, cai para a raiz do app
    // (o endereço continua o da rota, então o app abre na tela certa).
    const appPath = url.pathname.match(/\/app(?:\/(.*))?$/);
    const route = appPath ? (appPath[1] || "").replace(/\/$/, "") : null;
    const key = route === null ? url.pathname : route ? `./app/${route}/` : "./app/";
    event.respondWith(fetch(req).then((res) => { if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(key, copy)); } return res; })
      .catch(() => caches.match(key).then((hit) => hit || caches.match("./app/"))));
    return;
  }
  // Imagens da apresentação: rede primeiro, para tela nova não ficar presa no cache.
  if (url.pathname.includes("/apresentacao/")) {
    event.respondWith(fetch(req).then((res) => { if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); } return res; })
      .catch(() => caches.match(req)));
    return;
  }
  // Arquivos (inclusive os com hash em /app/_expo/ e /app/assets/): cache primeiro.
  event.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((res) => { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); return res; })));
});
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(self.clients.matchAll({ type: "window" }).then((list) => list[0] ? list[0].focus() : self.clients.openWindow("./app/")));
});
