// Monta a pasta docs/ do GitHub Pages:
//   docs/index.html         página de apresentação (indexada no Google)
//   docs/app/index.html     o aplicativo
//   docs/404.html           cópia do app; endereços antigos (/D-Conta/finance…) vão para /D-Conta/app/…
import fs from "node:fs";
import path from "node:path";

const base = (process.env.NYVO_BASE_URL || "").replace(/\/$/, "");
const root = base.replace(/\/app$/, "");
const analyticsId = "G-JDSFD059MF";
const analytics = `<script async src="https://www.googletagmanager.com/gtag/js?id=${analyticsId}"></script><script>window.dataLayer = window.dataLayer || []; function gtag(){dataLayer.push(arguments);} gtag('js', new Date()); gtag('config', '${analyticsId}');</script>`;
const analyticsStatic = `\n<script async src="https://www.googletagmanager.com/gtag/js?id=${analyticsId}"></script>\n<script>window.dataLayer = window.dataLayer || []; function gtag(){dataLayer.push(arguments);} gtag('js', new Date()); gtag('config', '${analyticsId}');</script>`;

fs.cpSync("site-static", "docs", { recursive: true });

// Mantém a medição de visitas em todas as páginas públicas a cada reconstrução.
const addAnalytics = (html, snippet = analytics) => html.includes(analyticsId)
  ? html
  : html.replace(/<head(\s[^>]*)?>/i, (head) => `${head}${snippet}`);
const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
  const file = path.join(dir, entry.name);
  return entry.isDirectory() ? walk(file) : [file];
});
for (const file of walk("docs")) {
  if (!file.endsWith(".html")) continue;
  if (file === path.join("docs", "app", "index.html") || file === path.join("docs", "404.html")) continue;
  if (/^google[a-z0-9]+\.html$/i.test(path.basename(file))) continue;
  const html = fs.readFileSync(file, "utf8");
  const updated = addAnalytics(html, analyticsStatic);
  if (updated !== html) fs.writeFileSync(file, updated);
}

// Limita para onde o app pode enviar dados e de onde pode carregar código.
const csp = `<meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self' 'unsafe-inline' https://www.googletagmanager.com; style-src 'self' 'unsafe-inline'; font-src 'self' data:; img-src 'self' data: blob: https://www.google-analytics.com; media-src 'self' data: blob:; connect-src 'self' https://bxwcqljlbrwpasfkmdhc.supabase.co https://www.google-analytics.com https://region1.google-analytics.com; object-src 'none'; base-uri 'self'; form-action 'self'">`;
let app = fs.readFileSync("docs/app/index.html", "utf8");
if (!app.includes(`${root}/conta.js`)) {
  app = app.replace("</body>", `<script src="${root}/conta.js" defer></script></body>`);
}
if (!app.includes("Content-Security-Policy")) {
  app = app.replace("<head>", `<head>${csp}`);
}
app = addAnalytics(app);
fs.writeFileSync("docs/app/index.html", app);
const legacy = `<script>(function(){var r=${JSON.stringify(root)},a=${JSON.stringify(base)},p=location.pathname;if(a!==r&&p.indexOf(r+"/")===0&&p.indexOf(a)!==0){location.replace(a+p.slice(r.length)+location.search+location.hash)}})()</script>`;
fs.writeFileSync("docs/404.html", app.replace("<head>", "<head>" + legacy));
console.log("docs pronto:", root || "/", "app em", base);
