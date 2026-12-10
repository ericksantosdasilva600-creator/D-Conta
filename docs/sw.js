// Dá Conta: funciona offline. Páginas: rede primeiro; sem internet, usa a última cópia salva daquela página.
// Os arquivos com hash do app (JS, CSS, fonte, imagens e sons) entram no precache:
// o finish-site.mjs troca o marcador abaixo pela lista gerada no build.
const CACHE = "nyvo-v62";
const APP_ROUTES = ["finance", "notes", "habits", "tasks", "settings", "onboarding", "login", "reminders", "support", "plans", "insights", "more", "planilha", "ferramentas", "oauth/callback"];
const APP_ASSETS = ["./app/_expo/static/css/web-10b9146202fca8f568229ee675219592.css","./app/_expo/static/js/web/entry-1e30c5b9faf67dc85c5c2587da24e9cb.js","./app/_expo/static/js/web/index-d2521e86b6070943a36aeb0976358082.js","./app/assets/__home/hatch/workspace/da-conta/site/node_modules/%40expo/vector-icons/build/vendor/react-native-vector-icons/Fonts/MaterialCommunityIcons.6e435534bd35da5fef04168860a9b8fa.ttf","./app/assets/__home/hatch/workspace/da-conta/site/node_modules/expo-router/assets/arrow_down.017bc6ba3fc25503e5eb5e53826d48a8.png","./app/assets/__home/hatch/workspace/da-conta/site/node_modules/expo-router/assets/error.d1ea1496f9057eb392d5bbf3732a61b7.png","./app/assets/__home/hatch/workspace/da-conta/site/node_modules/expo-router/assets/file.19eeb73b9593a38f8e9f418337fc7d10.png","./app/assets/__home/hatch/workspace/da-conta/site/node_modules/expo-router/assets/forward.d8b800c443b8972542883e0b9de2bdc6.png","./app/assets/__home/hatch/workspace/da-conta/site/node_modules/expo-router/assets/pkg.ab19f4cbc543357183a20571f68380a3.png","./app/assets/__home/hatch/workspace/da-conta/site/node_modules/expo-router/assets/react-navigation/elements/back-icon-mask.0a328cd9c1afd0afe8e3b1ec5165b1b4.png","./app/assets/__home/hatch/workspace/da-conta/site/node_modules/expo-router/assets/react-navigation/elements/back-icon.35ba0eaec5a4f5ed12ca16fabeae451d.png","./app/assets/__home/hatch/workspace/da-conta/site/node_modules/expo-router/assets/react-navigation/elements/clear-icon.c94f6478e7ae0cdd9f15de1fcb9e5e55.png","./app/assets/__home/hatch/workspace/da-conta/site/node_modules/expo-router/assets/react-navigation/elements/close-icon.808e1b1b9b53114ec2838071a7e6daa7.png","./app/assets/__home/hatch/workspace/da-conta/site/node_modules/expo-router/assets/react-navigation/elements/search-icon.286d67d3f74808a60a78d3ebf1a5fb57.png","./app/assets/__home/hatch/workspace/da-conta/site/node_modules/expo-router/assets/sitemap.412dd9275b6b48ad28f5e3d81bb1f626.png","./app/assets/__home/hatch/workspace/da-conta/site/node_modules/expo-router/assets/unmatched.20e71bdf79e3a97bf55fd9e164041578.png","./app/assets/assets/images/brand-mark.096322a796eeaff04867dfe81f8d6f2e.png","./app/assets/assets/sounds/nyvo_agua.53a75bbdcb942942ad391934c3cbf002.wav","./app/assets/assets/sounds/nyvo_livro.114adb90559b0d56c0f440af925bb803.wav","./app/assets/assets/sounds/nyvo_moedas.a790c2ee30c2becc95a70afeca4a2854.wav","./app/assets/assets/sounds/nyvo_remedio.0616ef5d6293ce9ff27b043a49d3bef8.wav","./app/assets/assets/sounds/nyvo_sino.bf9ac52b601829ea8ff3c0d2db256ba7.wav","./app/assets/assets/sounds/nyvo_treino.206a82f5e3d8133c47e4c82b58ef7b4c.wav"];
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
