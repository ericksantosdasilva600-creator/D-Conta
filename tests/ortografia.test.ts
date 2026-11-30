import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

/**
 * Guarda de ortografia: procura, nos textos que aparecem na tela, palavras comuns escritas sem acento
 * ("voce", "nao", "pagina"…) e erros já vistos ("condiciondo"). Códigos internos e palavras-chave de busca
 * (sem espaço ou fora de texto visível) não entram.
 */
const WRONG = [
  "voce", "voces", "nao", "tambem", "alem", "apos", "pagina", "paginas", "numero", "numeros", "codigo", "usuario", "usuarios",
  "configuracao", "configuracoes", "informacao", "informacoes", "opcao", "opcoes", "descricao", "transacao", "transacoes",
  "financas", "saude", "habito", "habitos", "cartao", "ultimo", "ultima", "proximo", "proxima", "periodo", "salario",
  "historico", "facil", "atencao", "obrigatorio", "disponivel", "possivel", "necessario", "condiciondo", "condicionado ar",
  "recomendacao", "exclusao", "alteracao", "confirmacao", "notificacao", "lembrete de pagamento nao",
];
// Antes da palavra vale hífen ("ar-condiciondo"); depois dela, hífen indica código ("financas-lancamentos").
const WRONG_RE = new RegExp(`(?<![\\p{L}@./_])(${WRONG.join("|")})(?![\\p{L}@./_-])`, "iu");

const ROOT = join(__dirname, "..");
function walk(dir: string, exts: string[], out: string[] = []) {
  for (const name of readdirSync(dir)) {
    if (["node_modules", "fb", "apresentacao", ".git"].includes(name)) continue;
    const full = join(dir, name);
    if (statSync(full).isDirectory()) walk(full, exts, out);
    else if (exts.some((e) => name.endsWith(e))) out.push(full);
  }
  return out;
}

/** Textos entre aspas com pelo menos um espaço, e texto solto dentro do JSX. */
function literals(source: string) {
  const found: string[] = [];
  for (const m of source.matchAll(/(["'`])((?:(?!\1)[^\\\n]|\\.)*)\1/g)) if (/\s/.test(m[2]) && /\p{L}/u.test(m[2]) && !/^[./@]|\/|=>|\$\{/.test(m[2])) found.push(m[2]);
  for (const m of source.matchAll(/>([^<>{}\n]{3,})</g)) found.push(m[1]);
  return found;
}
function htmlText(source: string) {
  return source.replace(/<(script|style)[\s\S]*?<\/\1>/gi, " ").replace(/<[^>]+>/g, " ").replace(/&[a-z]+;/g, " ");
}

describe("ortografia dos textos visíveis", () => {
  it("o app não tem palavra comum sem acento", () => {
    const bad: string[] = [];
    for (const file of [...walk(join(ROOT, "app"), [".tsx"]), ...walk(join(ROOT, "components"), [".tsx"])]) {
      for (const text of literals(readFileSync(file, "utf8"))) if (WRONG_RE.test(text)) bad.push(`${file.replace(ROOT, "")}: ${text.slice(0, 80)}`);
    }
    expect(bad).toEqual([]);
  });
  it("as páginas do site não têm palavra comum sem acento", () => {
    const bad: string[] = [];
    for (const file of walk(join(ROOT, "site-static"), [".html"])) {
      const text = htmlText(readFileSync(file, "utf8"));
      const m = WRONG_RE.exec(text);
      if (m) bad.push(`${file.replace(ROOT, "")}: ${m[0]}`);
    }
    expect(bad).toEqual([]);
  });
});

describe("o próprio detector", () => {
  it("pega palavra sem acento e o erro de grafia já visto", () => {
    expect(WRONG_RE.test("Informe sua pagina inicial")).toBe(true);
    expect(WRONG_RE.test("Vence logo: ar-condiciondo")).toBe(true);
    expect(WRONG_RE.test("Você nao pode esquecer")).toBe(true);
  });
  it("não reclama de texto certo, e-mail de exemplo e código", () => {
    expect(WRONG_RE.test("Informe sua página inicial")).toBe(false);
    expect(WRONG_RE.test("voce@email.com")).toBe(false);
    expect(WRONG_RE.test("financas-lancamentos")).toBe(false);
    expect(WRONG_RE.test("Aluguel pago. O saldo do mês foi atualizado.")).toBe(false);
  });
});
