// Empacota dist-web para o GitHub Pages com o app em <base> (ex.: /D-Conta/app):
//   <app>/index.html e <app>/<rota>/index.html   shells pequenos (sem JS/CSS/fonte embutidos)
//   <app>/_expo/static/...                       JS de entrada, chunks e CSS com hash
//   <app>/assets/...                             só os assets referenciados que o app usa
//                                                (fonte MaterialCommunityIcons, PNGs e WAVs;
//                                                 fontes de outros ícones não são copiadas)
// Uso: NYVO_BASE_URL=/D-Conta/app node scripts/pack-single-html.mjs dist-web docs/app/index.html
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const [dist, out] = process.argv.slice(2);
if (!dist || !out) throw new Error("uso: pack-single-html.mjs <dist-web> <docs/app/index.html>");
const base = (process.env.NYVO_BASE_URL || "").replace(/\/$/, "");
// O app mora em /D-Conta/app; a página de apresentação, o manifesto, os ícones e o service worker ficam na raiz /D-Conta.
const root = base.replace(/\/app$/, "");
const appDir = path.dirname(path.resolve(out));

// Todas as rotas válidas do app (sem dev/theme-lab, que não vai para o site).
const ROUTES = [
  "finance", "notes", "habits", "tasks", "settings", "onboarding", "login",
  "reminders", "support", "plans", "insights", "more", "planilha",
  "ferramentas", "oauth/callback",
];

const hash = (content) => crypto.createHash("sha256").update(content).digest("hex").slice(0, 32);
const readDist = (rel) => fs.readFileSync(path.join(dist, rel), "utf8");
// URL do dist (com ou sem a base) -> caminho relativo dentro de dist-web.
const toDistRel = (url) => {
  let p = decodeURIComponent(url.split(/[?#]/)[0]);
  if (base && (p === base || p.startsWith(base + "/"))) p = p.slice(base.length);
  const marker = ["/_expo/", "/assets/"].find((m) => p.includes(m));
  if (marker && !p.startsWith(marker)) p = p.slice(p.indexOf(marker));
  return p.replace(/^\//, "");
};
const writeApp = (rel, content) => {
  const file = path.join(appDir, rel);
  if (!file.startsWith(appDir + path.sep)) throw new Error(`caminho fora do app: ${rel}`);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content);
  return file;
};

// Limpa só o que este script gera, para hashes antigos não ficarem no repositório.
for (const rel of ["assets", "_expo", "dev", ...new Set(ROUTES.map((r) => r.split("/")[0]))]) {
  fs.rmSync(path.join(appDir, rel), { recursive: true, force: true });
}
for (const route of ROUTES) fs.rmSync(path.join(appDir, `${route}.html`), { force: true });
fs.mkdirSync(appDir, { recursive: true });

// Assets referenciados no JS/CSS: reescreve para base + /assets/... e copia só os usados.
const copiedAssets = new Set();
const wantedAsset = /(?:MaterialCommunityIcons\.[a-f0-9]+\.ttf|\.png|\.wav)$/i;
const rewriteAssets = (code) =>
  code.replace(/(["'])((?:(?!\1)[^\\])*?\/assets\/[^"']+)\1/g, (m, quote, url) => {
    const suffix = url.slice(url.indexOf("/assets/")); // /assets/...
    const rel = decodeURIComponent(suffix.slice(1)); // assets/...
    const source = path.join(dist, rel);
    if (wantedAsset.test(suffix) && fs.existsSync(source) && !copiedAssets.has(rel)) {
      copiedAssets.add(rel);
      writeApp(rel, fs.readFileSync(source));
    }
    // Fontes de outros ícones (não usadas) mantêm o caminho, só não são copiadas.
    return `${quote}${base}${suffix}${quote}`;
  });

// Chunks assíncronos referenciados pelo JS de entrada (ex.: _expo/static/js/web/index-<hash>.js).
const chunkUrls = new Map(); // caminho no dist -> URL pública com o novo hash
const visitingChunks = new Set();
const rewriteChunkRefs = (code) =>
  code.replace(/(["'])((?:(?!\1)[^\\])*?\/_expo\/static\/js\/web\/[^"']+\.js)\1/g, (m, quote, url) => {
    const rel = toDistRel(url);
    return fs.existsSync(path.join(dist, rel)) && !visitingChunks.has(rel)
      ? `${quote}${externalizeChunk(rel)}${quote}`
      : m;
  });
const externalizeChunk = (rel) => {
  if (chunkUrls.has(rel)) return chunkUrls.get(rel);
  visitingChunks.add(rel);
  const code = rewriteAssets(rewriteChunkRefs(readDist(rel)));
  visitingChunks.delete(rel);
  const name = `${path.basename(rel).replace(/-[a-f0-9]+\.js$/i, "")}-${hash(code)}.js`;
  const outRel = path.posix.join("_expo/static/js/web", name);
  writeApp(outRel, code);
  const url = `${base}/${outRel}`;
  chunkUrls.set(rel, url);
  return url;
};

const indexHtml = readDist("index.html");
const cssHref = indexHtml.match(/<link rel="stylesheet" href="([^"]+)">/)?.[1];
const jsSrc = indexHtml.match(/<script src="([^"]+)" defer><\/script>/)?.[1];
if (!cssHref || !jsSrc) throw new Error("index.html do dist sem CSS/JS de entrada reconhecíveis");

// CSS externo com hash do conteúdo.
const css = rewriteAssets(readDist(toDistRel(cssHref))).replace(
  /url\((["']?)(\/[^)"']*\/_expo\/[^)"']+)\1\)/g,
  (m, q, url) => `url(${q}${base}/${toDistRel(url)}${q})`,
);
const cssRel = `_expo/static/css/web-${hash(css)}.css`;
writeApp(cssRel, css);
const cssUrl = `${base}/${cssRel}`;

// JS de entrada externo: primeiro os chunks que ele referencia, depois os assets.
const js = rewriteAssets(rewriteChunkRefs(readDist(toDistRel(jsSrc))));
const jsRel = `_expo/static/js/web/entry-${hash(js)}.js`;
writeApp(jsRel, js);
const jsUrl = `${base}/${jsRel}`;

// Boot: rotas válidas ficam como estão; endereço desconhecido volta para a raiz do app.
const validPaths = [
  base, `${base}/`,
  ...ROUTES.flatMap((r) => [`${base}/${r}`, `${base}/${r}/`]),
];
const sw = `<script>if("serviceWorker" in navigator&&location.protocol==="https:"){var dcR=false;navigator.serviceWorker.addEventListener("controllerchange",function(){if(dcR||sessionStorage.getItem("dc-sw-reloaded"))return;dcR=true;sessionStorage.setItem("dc-sw-reloaded","1");location.reload()});addEventListener("load",function(){navigator.serviceWorker.register(${JSON.stringify(root + "/sw.js")},{scope:${JSON.stringify(root + "/")}}).then(function(reg){reg.update();document.addEventListener("visibilitychange",function(){if(!document.hidden)reg.update()})}).catch(function(){})})}</script>`;
const boot = sw + `<script>try{if(!${JSON.stringify(validPaths)}.includes(location.pathname))history.replaceState(null,"",${JSON.stringify(base + "/")}+location.search+location.hash)}catch(e){}</script>`;

const makeShell = (source) =>
  source
    .replace(/<html\s+lang="en">/, '<html lang="pt-BR">')
    .replace("</head>", `<style>html,body{background:#F4F1E8;color-scheme:light}</style><meta name="theme-color" content="#14745B"/><meta name="description" content="Dá Conta é um organizador pessoal grátis: controle de gastos, contas fixas e cartão, hábitos, estudos e tarefas num lugar só. Funciona sem conta e no celular."/><meta property="og:title" content="Dá Conta: você dá conta, a gente organiza"/><meta property="og:description" content="Grátis, sem anúncios e funciona sem conta. Gastos, contas, hábitos, estudos e tarefas num app só."/><meta property="og:type" content="website"/><meta property="og:locale" content="pt_BR"/><meta property="og:image" content="https://ericksantosdasilva600-creator.github.io/D-Conta/icon-512.png"/><meta name="twitter:card" content="summary"/><meta name="robots" content="noindex"/><link rel="manifest" href="${root}/manifest.webmanifest"/><link rel="apple-touch-icon" href="${root}/icon-192.png"/><meta name="apple-mobile-web-app-capable" content="yes"/><meta name="mobile-web-app-capable" content="yes"/><meta name="apple-mobile-web-app-title" content="Dá Conta"/></head>`)
    .replace(/<title[^>]*><\/title>/, "<title>Dá Conta: organize dinheiro, hábitos e tarefas</title>")
    .replace(/<link rel="icon" href="[^"]+"\/>/, `<link rel="icon" type="image/png" href="${root}/icon-192.png"/>`)
    .replace(/<link rel="preload" href="[^"]+" as="style">/, `<link rel="preload" href="${cssUrl}" as="style">`)
    .replace(/<link rel="stylesheet" href="[^"]+">/, `<link rel="stylesheet" href="${cssUrl}">`)
    .replace(/<script src="[^"]+" defer><\/script>/, () => `${boot}<script src="${jsUrl}" defer></script>`);

// Shell da raiz + uma página real por rota (usa o HTML pré-renderizado da rota quando existe).
writeApp("index.html", makeShell(indexHtml));
for (const route of ROUTES) {
  const routeSource = path.join(dist, `${route}.html`);
  const source = fs.existsSync(routeSource) ? fs.readFileSync(routeSource, "utf8") : indexHtml;
  const shell = makeShell(source);
  writeApp(path.join(route, "index.html"), shell);
  // Cópia <rota>.html: o GitHub Pages serve /app/settings com 200 direto (sem redirect p/ barra).
  writeApp(`${route}.html`, shell);
}

const size = (rel) => fs.statSync(path.join(appDir, rel)).size;
console.log(
  `${out} ${(size("index.html") / 1024).toFixed(1)} KB | JS ${(size(jsRel) / 1048576).toFixed(2)} MB` +
  ` | CSS ${(size(cssRel) / 1024).toFixed(1)} KB | assets copiados: ${copiedAssets.size}` +
  ` | rotas: ${ROUTES.length}`,
);
