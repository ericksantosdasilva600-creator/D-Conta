// Monta a pasta docs/ do GitHub Pages:
//   docs/index.html               página de apresentação (indexada no Google)
//   docs/app/index.html           o aplicativo (shell pequeno; JS/CSS/assets em docs/app/_expo e docs/app/assets)
//   docs/app/<rota>/index.html    uma página real por rota do app, mesmo shell
//   docs/404.html                 cópia do shell; endereços antigos (/D-Conta/finance…) vão para /D-Conta/app/…
// Rodar duas vezes não duplica GA/CSP/conta.js nem apaga assets ou rotas gerados pelo pack.
import fs from "node:fs";
import path from "node:path";

const base = (process.env.NYVO_BASE_URL || "").replace(/\/$/, "");
const root = base.replace(/\/app$/, "");
const analyticsId = "G-JDSFD059MF";
const analytics = `<script async src="https://www.googletagmanager.com/gtag/js?id=${analyticsId}"></script><script>window.dataLayer = window.dataLayer || []; function gtag(){dataLayer.push(arguments);} gtag('js', new Date()); gtag('config', '${analyticsId}');</script>`;
const analyticsStatic = `\n<script async src="https://www.googletagmanager.com/gtag/js?id=${analyticsId}"></script>\n<script>window.dataLayer = window.dataLayer || []; function gtag(){dataLayer.push(arguments);} gtag('js', new Date()); gtag('config', '${analyticsId}');</script>`;

// Copia o site estático por cima; arquivos gerados pelo pack (app/assets, app/_expo,
// app/<rota>/) não existem em site-static e por isso sobrevivem à cópia.
fs.cpSync("site-static", "docs", { recursive: true });

const walk = (dir) => (fs.existsSync(dir)
  ? fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
      const file = path.join(dir, entry.name);
      return entry.isDirectory() ? walk(file) : [file];
    })
  : []);
const appDir = path.join("docs", "app");
const isAppShell = (file) =>
  file === path.join("docs", "404.html") ||
  (file.startsWith(appDir + path.sep) && file.endsWith(".html"));

// Mantém a medição de visitas em todas as páginas públicas a cada reconstrução.
const addAnalytics = (html, snippet = analytics) => html.includes(analyticsId)
  ? html
  : html.replace(/<head(\s[^>]*)?>/i, (head) => `${head}${snippet}`);
for (const file of walk("docs")) {
  if (!file.endsWith(".html") || isAppShell(file)) continue;
  if (/^google[a-z0-9]+\.html$/i.test(path.basename(file))) continue;
  const html = fs.readFileSync(file, "utf8");
  const updated = addAnalytics(html, analyticsStatic);
  if (updated !== html) fs.writeFileSync(file, updated);
}

// Limita para onde o app pode enviar dados e de onde pode carregar código.
// Aplicado ao shell da raiz, a cada rota e ao 404, sem duplicar em reexecuções.
const csp = `<meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self' 'unsafe-inline' https://www.googletagmanager.com; style-src 'self' 'unsafe-inline'; font-src 'self' data:; img-src 'self' data: blob: https://www.google-analytics.com; media-src 'self' data: blob:; connect-src 'self' https://bxwcqljlbrwpasfkmdhc.supabase.co https://www.google-analytics.com https://region1.google-analytics.com; object-src 'none'; base-uri 'self'; form-action 'self'">`;
const finishShell = (html) => {
  let out = addAnalytics(html);
  if (!out.includes(`${root}/conta.js`)) {
    out = out.replace("</body>", `<script src="${root}/conta.js" defer></script></body>`);
  }
  if (!out.includes("Content-Security-Policy")) {
    // CSP logo após <head>, antes de qualquer script (inclusive o do GA).
    out = out.replace(/<head(\s[^>]*)?>/i, (head) => `${head}${csp}`);
  }
  return out;
};
let app = "";
for (const file of walk(appDir).filter((f) => f.endsWith(".html"))) {
  const html = fs.readFileSync(file, "utf8");
  const updated = finishShell(html);
  if (updated !== html) fs.writeFileSync(file, updated);
  if (file === path.join(appDir, "index.html")) app = updated;
}
if (!app) throw new Error("docs/app/index.html não encontrado; rode o pack-single-html antes");
const legacy = `<script>(function(){var r=${JSON.stringify(root)},a=${JSON.stringify(base)},p=location.pathname;if(a!==r&&p.indexOf(r+"/")===0&&p.indexOf(a)!==0){location.replace(a+p.slice(r.length)+location.search+location.hash)}})()</script>`;
// Legado depois da CSP (para a política valer também para ele); 404 é regenerado a cada rodada.
fs.writeFileSync(
  path.join("docs", "404.html"),
  app.includes(csp) ? app.replace(csp, csp + legacy) : app.replace(/<head(\s[^>]*)?>/i, (head) => head + legacy),
);

// Service worker: injeta a lista de arquivos com hash do app no precache.
// docs/sw.js acabou de ser copiado de site-static, então o marcador sempre está lá
// e rodar de novo gera o mesmo arquivo.
const swFile = path.join("docs", "sw.js");
if (fs.existsSync(swFile)) {
  const assets = ["_expo", "assets"]
    .flatMap((dir) => walk(path.join(appDir, dir)))
    .filter((file) => /\.(?:js|css|ttf|png|wav)$/i.test(file))
    .map((file) => "./" + path.relative("docs", file).split(path.sep).map(encodeURIComponent).join("/"))
    .sort();
  const sw = fs.readFileSync(swFile, "utf8");
  const updated = sw.replace("/*__APP_ASSETS__*/[]", JSON.stringify(assets));
  if (updated !== sw) fs.writeFileSync(swFile, updated);
  console.log("sw precache:", assets.length, "arquivos do app");
}
console.log("docs pronto:", root || "/", "app em", base);
