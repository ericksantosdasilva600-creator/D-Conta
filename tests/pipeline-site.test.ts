import { describe, expect, it } from "vitest";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

// Pipeline do site (pack + finish) sobre um dist-web falso, sem rebuild do Expo:
// shell pequeno, assets externos seletivos, rota real por tela e finish idempotente.
const ROUTES = [
  "finance", "notes", "habits", "tasks", "settings", "onboarding", "login",
  "reminders", "support", "plans", "insights", "more", "planilha",
  "ferramentas", "oauth/callback",
];
const repo = path.resolve(__dirname, "..");

function fixture() {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "da-conta-pipeline-"));
  const dist = path.join(tmp, "dist-web");
  const write = (rel: string, content: string) => {
    const file = path.join(dist, rel);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, content);
  };
  const shell = (extra = "") =>
    `<!DOCTYPE html><html  lang="en"><head><title data-rh="true"></title>` +
    `<link rel="icon" href="/D-Conta/app/favicon.ico"/>` +
    `<link rel="preload" href="/D-Conta/app/_expo/static/css/web-abc.css" as="style">` +
    `<link rel="stylesheet" href="/D-Conta/app/_expo/static/css/web-abc.css"></head>` +
    `<body><div id="root">${extra}</div>` +
    `<script src="/D-Conta/app/_expo/static/js/web/entry-abc.js" defer></script>\n</body></html>`;
  write("index.html", shell());
  write("settings.html", shell("ajustes"));
  write("oauth/callback.html", shell());
  write("dev/theme-lab.html", shell("dev"));
  write("_expo/static/css/web-abc.css", "body{margin:0}");
  write(
    "_expo/static/js/web/entry-abc.js",
    [
      `var chunk="/D-Conta/app/_expo/static/js/web/index-def.js";`,
      `var font="/assets/node_modules/@expo/vector-icons/Fonts/MaterialCommunityIcons.1111aaaa.ttf";`,
      `var other="/D-Conta/app/assets/node_modules/@expo/vector-icons/Fonts/AntDesign.2222bbbb.ttf";`,
      `var img="/assets/assets/images/brand-mark.3333cccc.png";`,
      `var som="/assets/assets/sounds/nyvo_sino.4444dddd.wav";`,
    ].join("\n"),
  );
  write("_expo/static/js/web/index-def.js", "export const x=1;");
  write("assets/node_modules/@expo/vector-icons/Fonts/MaterialCommunityIcons.1111aaaa.ttf", "FONTE");
  write("assets/node_modules/@expo/vector-icons/Fonts/AntDesign.2222bbbb.ttf", "OUTRA");
  write("assets/assets/images/brand-mark.3333cccc.png", "PNG");
  write("assets/assets/sounds/nyvo_sino.4444dddd.wav", "WAV");
  write("favicon.ico", "ICO");
  return { tmp, dist };
}

const run = (script: string, args: string[], cwd: string) =>
  execFileSync("node", [path.join(repo, "scripts", script), ...args], {
    cwd,
    env: { ...process.env, NYVO_BASE_URL: "/D-Conta/app" },
    encoding: "utf8",
  });

describe("pipeline rotas + bundle", () => {
  it("externaliza JS/CSS/fonte, gera rotas reais e o finish é idempotente", () => {
    const { tmp, dist } = fixture();
    const appDir = path.join(tmp, "docs", "app");
    fs.mkdirSync(appDir, { recursive: true });
    run("pack-single-html.mjs", [dist, path.join(appDir, "index.html")], tmp);

    const html = fs.readFileSync(path.join(appDir, "index.html"), "utf8");
    expect(html).toContain('name="robots" content="noindex"');
    expect(html).not.toContain("FONTE");
    const jsUrl = html.match(/<script src="(\/D-Conta\/app\/_expo\/static\/js\/web\/entry-[a-f0-9]+\.js)" defer>/)?.[1];
    const cssUrl = html.match(/<link rel="stylesheet" href="(\/D-Conta\/app\/_expo\/static\/css\/web-[a-f0-9]+\.css)">/)?.[1];
    expect(jsUrl).toBeTruthy();
    expect(cssUrl).toBeTruthy();

    const js = fs.readFileSync(path.join(appDir, jsUrl!.replace("/D-Conta/app/", "")), "utf8");
    // Assets reescritos para a base; só os usados são copiados.
    expect(js).toContain('"/D-Conta/app/assets/node_modules/@expo/vector-icons/Fonts/MaterialCommunityIcons.1111aaaa.ttf"');
    expect(js).toContain('"/D-Conta/app/assets/assets/sounds/nyvo_sino.4444dddd.wav"');
    expect(js).toMatch(/"\/D-Conta\/app\/_expo\/static\/js\/web\/index-[a-f0-9]+\.js"/);
    const copied = (rel: string) => fs.existsSync(path.join(appDir, rel));
    expect(copied("assets/node_modules/@expo/vector-icons/Fonts/MaterialCommunityIcons.1111aaaa.ttf")).toBe(true);
    expect(copied("assets/node_modules/@expo/vector-icons/Fonts/AntDesign.2222bbbb.ttf")).toBe(false);
    expect(copied("assets/assets/images/brand-mark.3333cccc.png")).toBe(true);
    expect(copied("assets/assets/sounds/nyvo_sino.4444dddd.wav")).toBe(true);

    // Boot não reescreve rota válida (com ou sem barra) e manda desconhecida para a raiz.
    for (const p of ["/D-Conta/app", "/D-Conta/app/", "/D-Conta/app/settings", "/D-Conta/app/oauth/callback/"]) {
      expect(html).toContain(JSON.stringify(p));
    }

    for (const route of ROUTES) {
      const page = fs.readFileSync(path.join(appDir, route, "index.html"), "utf8");
      expect(page).toContain(jsUrl!);
      expect(page).toContain('content="noindex"');
    }
    expect(fs.existsSync(path.join(appDir, "dev"))).toBe(false);

    // Finish sobre uma cópia mínima de site-static, duas vezes.
    const siteStatic = path.join(tmp, "site-static");
    fs.mkdirSync(siteStatic, { recursive: true });
    fs.copyFileSync(path.join(repo, "site-static", "sw.js"), path.join(siteStatic, "sw.js"));
    fs.writeFileSync(path.join(siteStatic, "index.html"), "<html><head></head><body>oi</body></html>");
    run("finish-site.mjs", [], tmp);
    const once = new Map(
      ["docs/app/index.html", "docs/app/settings/index.html", "docs/404.html", "docs/sw.js", "docs/index.html"]
        .map((rel) => [rel, fs.readFileSync(path.join(tmp, rel), "utf8")]),
    );
    run("finish-site.mjs", [], tmp);
    for (const [rel, content] of once) {
      expect(fs.readFileSync(path.join(tmp, rel), "utf8"), rel).toBe(content);
    }

    const settings = once.get("docs/app/settings/index.html")!;
    expect(settings.match(/Content-Security-Policy/g)).toHaveLength(1);
    expect(settings.match(/G-JDSFD059MF/g)!.length).toBeGreaterThanOrEqual(1);
    expect(settings.match(/\/D-Conta\/conta\.js/g)).toHaveLength(1);
    const notFound = once.get("docs/404.html")!;
    expect(notFound).toContain("location.replace(a+p.slice(r.length)");
    expect(notFound.match(/Content-Security-Policy/g)).toHaveLength(1);
    const sw = once.get("docs/sw.js")!;
    expect(sw).toContain('"nyvo-v56"');
    expect(sw).toContain("./app/_expo/static/js/web/entry-");
    expect(sw).toContain("MaterialCommunityIcons.1111aaaa.ttf");
    // Assets e rotas sobrevivem à cópia do site-static.
    expect(copied("assets/assets/sounds/nyvo_sino.4444dddd.wav")).toBe(true);
    expect(fs.existsSync(path.join(appDir, "oauth/callback/index.html"))).toBe(true);
  });
});
