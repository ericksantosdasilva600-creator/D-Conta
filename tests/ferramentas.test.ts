import { readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { TOOLS, TOOL_CATEGORIES, filterTools, toolUrl } from "../lib/ferramentas";

const pages = (dir: string) => readdirSync(join(__dirname, "..", "site-static", dir)).filter((f) => f.endsWith(".html") && f !== "index.html").map((f) => f.replace(/\.html$/, ""));

describe("aba Ferramentas", () => {
  it("toda calculadora e todo guia do site está no catálogo, e nada sobra", () => {
    for (const kind of ["calculadoras", "guias"] as const) {
      const inCatalog = TOOLS.filter((t) => t.kind === kind).map((t) => t.slug).sort();
      expect(inCatalog).toEqual(pages(kind).sort());
    }
  });
  it("categorias existem e não há repetidos", () => {
    expect(TOOLS.every((t) => (TOOL_CATEGORIES as readonly string[]).includes(t.category))).toBe(true);
    expect(new Set(TOOLS.map((t) => `${t.kind}/${t.slug}`)).size).toBe(TOOLS.length);
  });
  it("busca ignora acento e maiúscula e acha pelo nome comum", () => {
    expect(filterTools("pomodoro").map((t) => t.slug)).toContain("pomodoro-online");
    expect(filterTools("13").map((t) => t.slug)).toContain("13-salario");
    expect(filterTools("SALARIO").length).toBeGreaterThan(2);
    expect(filterTools("poupanca").map((t) => t.slug)).toContain("quanto-rende");
    expect(filterTools("zzzz")).toEqual([]);
    expect(filterTools("", "Guias").every((t) => t.kind === "guias")).toBe(true);
  });
  it("monta o endereço da página", () => {
    expect(toolUrl({ slug: "ferias", kind: "calculadoras" }, "/D-Conta")).toBe("/D-Conta/calculadoras/ferias.html");
    expect(toolUrl({ slug: "criar-habitos", kind: "guias" }, "https://x.io/D-Conta")).toBe("https://x.io/D-Conta/guias/criar-habitos.html");
  });
});
