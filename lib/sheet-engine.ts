/**
 * Motor da aba Planilha: endereços (A1), leitura de valores no jeito brasileiro,
 * fórmulas em português e em inglês e formatação. Sem dependências: dá para testar no Node.
 */

export type CellFormat = "auto" | "num" | "brl" | "pct" | "date" | "text";
/** Cores de fundo permitidas: só as da paleta, cada uma com a sua função. */
export type CellBg = "green" | "blue" | "amber" | "coral" | "paper";
export type Cell = { v: string; fmt?: CellFormat; b?: boolean; bg?: CellBg };
export type SheetTab = { id: string; name: string; cells: Record<string, Cell>; rows: number; cols: number; widths: Record<string, number>; freeze: boolean };

export type Value = number | string | boolean | SheetError | null;
export class SheetError { constructor(public code: string) {} toString() { return this.code; } }
const ERR = { ref: "#REF!", div0: "#DIV/0!", name: "#NOME?", value: "#VALOR!", cycle: "#CICLO!", na: "#N/D" } as const;
const err = (code: string) => new SheetError(code);
export const isError = (v: unknown): v is SheetError => v instanceof SheetError;

export const BG_COLORS: Record<CellBg, string> = { green: "#E7F2ED", blue: "#EAF2F8", amber: "#F7F0DF", coral: "#F9ECE7", paper: "#F7F5EF" };
export const MAX_ROWS = 2000;
export const MAX_COLS = 52;

// ---------- Endereços ----------
export function colName(index: number): string {
  let n = index + 1, s = "";
  while (n > 0) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); }
  return s;
}
export function colIndex(name: string): number {
  let n = 0;
  for (const ch of name.toUpperCase()) n = n * 26 + (ch.charCodeAt(0) - 64);
  return n - 1;
}
export const cellKey = (c: number, r: number) => `${colName(c)}${r + 1}`;
export function parseRef(ref: string): { c: number; r: number } | null {
  const m = /^\$?([A-Za-z]{1,2})\$?(\d{1,5})$/.exec(ref.trim());
  if (!m) return null;
  const c = colIndex(m[1]), r = Number(m[2]) - 1;
  return c >= 0 && r >= 0 ? { c, r } : null;
}

// ---------- Leitura de valores digitados ----------
/** Converte texto no formato brasileiro (ou inglês) em número. "R$ 1.234,56" → 1234.56; "10%" → 0.1. */
export function parseNumberBR(input: string): number | null {
  let s = input.trim();
  if (!s) return null;
  let pct = false;
  if (s.endsWith("%")) { pct = true; s = s.slice(0, -1).trim(); }
  let neg = false;
  if (/^-\s*R\$/i.test(s)) { neg = true; s = s.replace(/^-\s*/, ""); }
  s = s.replace(/^R\$\s*/i, "").replace(/\s/g, "");
  if (/^\(.*\)$/.test(s)) { neg = true; s = s.slice(1, -1); }
  if (s.startsWith("-")) { neg = !neg; s = s.slice(1); } else if (s.startsWith("+")) s = s.slice(1);
  if (!/^[\d.,]+$/.test(s) || !/\d/.test(s)) return null;
  const lastComma = s.lastIndexOf(","), lastDot = s.lastIndexOf(".");
  let normalized: string;
  if (lastComma >= 0 && lastDot >= 0) {
    // O separador que aparece por último é o decimal.
    normalized = lastComma > lastDot ? s.replace(/\./g, "").replace(",", ".") : s.replace(/,/g, "");
  } else if (lastComma >= 0) {
    const parts = s.split(",");
    normalized = parts.length === 2 ? `${parts[0]}.${parts[1]}` : s.replace(/,/g, "");
  } else if (lastDot >= 0) {
    const parts = s.split(".");
    // "1.234" no Brasil é milhar; "1.5" é decimal.
    normalized = parts.length > 2 || (parts.length === 2 && parts[1].length === 3 && parts[0] !== "0") ? s.replace(/\./g, "") : s;
  } else normalized = s;
  if (normalized.split(".").length > 2) return null;
  const n = Number(normalized);
  if (!Number.isFinite(n)) return null;
  const v = neg ? -n : n;
  return pct ? v / 100 : v;
}

const EPOCH = Date.UTC(1899, 11, 30);
/** Datas viram número de dias (igual ao Excel), para poder somar e subtrair. */
export function parseDateBR(input: string): number | null {
  const m = /^(\d{1,2})\/(\d{1,2})\/(\d{2}|\d{4})$/.exec(input.trim());
  if (!m) return null;
  const d = Number(m[1]), mo = Number(m[2]);
  let y = Number(m[3]);
  if (m[3].length === 2) y += 2000;
  const t = Date.UTC(y, mo - 1, d);
  const date = new Date(t);
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== mo - 1 || date.getUTCDate() !== d) return null;
  return Math.round((t - EPOCH) / 86400000);
}
export function serialToDate(serial: number): string {
  const d = new Date(EPOCH + Math.round(serial) * 86400000);
  return `${String(d.getUTCDate()).padStart(2, "0")}/${String(d.getUTCMonth() + 1).padStart(2, "0")}/${d.getUTCFullYear()}`;
}

/** Valor "cru" de uma célula sem fórmula. */
export function literalValue(cell: Cell | undefined): Value {
  if (!cell || cell.v === "") return null;
  const raw = cell.v;
  if (cell.fmt === "text") return raw;
  if (raw.startsWith("'")) return raw.slice(1);
  const date = parseDateBR(raw);
  if (date !== null) return date;
  const n = parseNumberBR(raw);
  if (n !== null) return n;
  const up = raw.trim().toUpperCase();
  if (up === "VERDADEIRO" || up === "TRUE") return true;
  if (up === "FALSO" || up === "FALSE") return false;
  return raw;
}

/** Formato que a célula ganha sozinha pelo que foi digitado (R$, %, data). */
export function inferFormat(raw: string): CellFormat {
  const s = raw.trim();
  if (/^-?R\$/i.test(s)) return "brl";
  if (/%$/.test(s) && parseNumberBR(s) !== null) return "pct";
  if (parseDateBR(s) !== null) return "date";
  return "auto";
}

// ---------- Fórmulas ----------
type Tok = { t: "num"; v: number } | { t: "str"; v: string } | { t: "ref"; v: string } | { t: "name"; v: string } | { t: "op"; v: string };

function tokenize(src: string): Tok[] {
  const out: Tok[] = [];
  let i = 0;
  while (i < src.length) {
    const ch = src[i];
    if (/\s/.test(ch)) { i++; continue; }
    if (ch === '"') {
      let j = i + 1, s = "";
      while (j < src.length) { if (src[j] === '"') { if (src[j + 1] === '"') { s += '"'; j += 2; continue; } break; } s += src[j++]; }
      if (j >= src.length) throw err(ERR.value);
      out.push({ t: "str", v: s }); i = j + 1; continue;
    }
    // Referência a outra aba: 'Janeiro 2026'!A1 ou Janeiro!A1
    if (ch === "'") {
      const j = src.indexOf("'", i + 1);
      if (j < 0 || src[j + 1] !== "!") throw err(ERR.ref);
      const m = /^\$?[A-Za-z]{1,2}\$?\d+(?::\$?[A-Za-z]{1,2}\$?\d+)?/.exec(src.slice(j + 2));
      if (!m) throw err(ERR.ref);
      out.push({ t: "ref", v: `${src.slice(i + 1, j)}!${m[0]}` }); i = j + 2 + m[0].length; continue;
    }
    const num = /^\d+(?:[.,]\d+)?(?:[eE][+-]?\d+)?/.exec(src.slice(i));
    if (num && !/[A-Za-z_]/.test(src[i + num[0].length] ?? "")) {
      // Vírgula entre dígitos é decimal (jeito brasileiro); separe argumentos com ";".
      out.push({ t: "num", v: Number(num[0].replace(",", ".")) }); i += num[0].length; continue;
    }
    // A1, $A$1, A1:B10 (sem ser começo de nome de função ou de aba).
    const ref = /^\$?[A-Za-z]{1,2}\$?\d+(?::\$?[A-Za-z]{1,2}\$?\d+)?/.exec(src.slice(i));
    if (ref && !/[A-Za-z0-9_.(!]/.test(src[i + ref[0].length] ?? "")) { out.push({ t: "ref", v: ref[0] }); i += ref[0].length; continue; }
    // Nome de função (SOMA, CONT.SE) ou referência a outra aba sem aspas (Janeiro!A1:A5).
    const word = /^[A-Za-zÀ-ÿ_][A-Za-zÀ-ÿ0-9_.]*(?:!\$?[A-Za-z]{1,2}\$?\d+(?::\$?[A-Za-z]{1,2}\$?\d+)?)?/.exec(src.slice(i));
    if (word) { out.push({ t: word[0].includes("!") ? "ref" : "name", v: word[0] }); i += word[0].length; continue; }
    const two = src.slice(i, i + 2);
    if (two === "<=" || two === ">=" || two === "<>") { out.push({ t: "op", v: two }); i += 2; continue; }
    if ("+-*/^&=<>(),;%".includes(ch)) {
      // "," fora de número separa argumentos (jeito inglês), igual a ";".
      out.push({ t: "op", v: ch === "," ? ";" : ch }); i++; continue;
    }
    throw err(ERR.name);
  }
  return out;
}

type Node =
  | { k: "lit"; v: Value }
  | { k: "ref"; v: string }
  | { k: "un"; op: string; a: Node }
  | { k: "bin"; op: string; a: Node; b: Node }
  | { k: "pct"; a: Node }
  | { k: "fn"; name: string; args: Node[] };

function parse(tokens: Tok[]): Node {
  let p = 0;
  const peek = () => tokens[p];
  const isOp = (v: string) => { const t = tokens[p]; return t && t.t === "op" && t.v === v; };
  const expect = (v: string) => { if (!isOp(v)) throw err(ERR.value); p++; };
  const comparison = (): Node => {
    let a = concat();
    for (;;) {
      const t = peek();
      if (t && t.t === "op" && ["=", "<>", "<", ">", "<=", ">="].includes(t.v)) { p++; a = { k: "bin", op: t.v, a, b: concat() }; } else return a;
    }
  };
  const concat = (): Node => { let a = additive(); while (isOp("&")) { p++; a = { k: "bin", op: "&", a, b: additive() }; } return a; };
  const additive = (): Node => { let a = term(); for (;;) { const t = peek(); if (t && t.t === "op" && (t.v === "+" || t.v === "-")) { p++; a = { k: "bin", op: t.v, a, b: term() }; } else return a; } };
  const term = (): Node => { let a = power(); for (;;) { const t = peek(); if (t && t.t === "op" && (t.v === "*" || t.v === "/")) { p++; a = { k: "bin", op: t.v, a, b: power() }; } else return a; } };
  const power = (): Node => { let a = unary(); while (isOp("^")) { p++; a = { k: "bin", op: "^", a, b: unary() }; } return a; };
  const unary = (): Node => { const t = peek(); if (t && t.t === "op" && (t.v === "-" || t.v === "+")) { p++; return { k: "un", op: t.v, a: unary() }; } return postfix(); };
  const postfix = (): Node => { let a = primary(); while (isOp("%")) { p++; a = { k: "pct", a }; } return a; };
  const primary = (): Node => {
    const t = tokens[p++];
    if (!t) throw err(ERR.value);
    if (t.t === "num") return { k: "lit", v: t.v };
    if (t.t === "str") return { k: "lit", v: t.v };
    if (t.t === "ref") return { k: "ref", v: t.v };
    if (t.t === "name") {
      const up = t.v.toUpperCase();
      if (isOp("(")) {
        p++;
        const args: Node[] = [];
        if (!isOp(")")) { for (;;) { args.push(isOp(";") || isOp(")") ? { k: "lit", v: null } : comparison()); if (isOp(";")) { p++; continue; } break; } }
        expect(")");
        return { k: "fn", name: up, args };
      }
      if (up === "VERDADEIRO" || up === "TRUE") return { k: "lit", v: true };
      if (up === "FALSO" || up === "FALSE") return { k: "lit", v: false };
      throw err(ERR.name);
    }
    if (t.v === "(") { const e = comparison(); expect(")"); return e; }
    throw err(ERR.value);
  };
  const node = comparison();
  if (p < tokens.length) throw err(ERR.value);
  return node;
}

const strip = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "");
/** Nomes em português e inglês apontando para a mesma função. Acentos são opcionais. */
const FN_ALIASES: Record<string, string> = {
  SOMA: "SUM", SUM: "SUM", MEDIA: "AVERAGE", AVERAGE: "AVERAGE", MINIMO: "MIN", MIN: "MIN", MAXIMO: "MAX", MAX: "MAX",
  SE: "IF", IF: "IF", "CONT.SE": "COUNTIF", COUNTIF: "COUNTIF", SOMASE: "SUMIF", SUMIF: "SUMIF",
  "CONT.VALORES": "COUNTA", COUNTA: "COUNTA", "CONT.NUM": "COUNT", COUNT: "COUNT", ARRED: "ROUND", ROUND: "ROUND",
  HOJE: "TODAY", TODAY: "TODAY", ABS: "ABS",
};
export const FUNCTION_NAMES_PT = ["SOMA", "MÉDIA", "MÍNIMO", "MÁXIMO", "SE", "CONT.SE", "SOMASE", "CONT.VALORES", "CONT.NÚM", "ARRED", "HOJE", "ABS"];

type Range = { kind: "range"; values: Value[] };
type Evaluated = Value | Range;

export type Resolver = (tabName: string | null, ref: string) => Value | Value[];

function toNum(v: Value): number | SheetError {
  if (isError(v)) return v;
  if (v === null || v === "") return 0;
  if (typeof v === "number") return v;
  if (typeof v === "boolean") return v ? 1 : 0;
  const n = parseNumberBR(v);
  return n === null ? err(ERR.value) : n;
}
const toStr = (v: Value) => v === null ? "" : typeof v === "boolean" ? (v ? "VERDADEIRO" : "FALSO") : typeof v === "number" ? String(v) : isError(v) ? v.code : v;
const toBool = (v: Value): boolean | SheetError => isError(v) ? v : typeof v === "boolean" ? v : typeof v === "number" ? v !== 0 : v === null || v === "" ? false : (() => { const u = v.toUpperCase(); return u === "VERDADEIRO" || u === "TRUE" ? true : u === "FALSO" || u === "FALSE" ? false : err(ERR.value); })();

function matchesCriteria(value: Value, criteria: Value): boolean {
  if (isError(value)) return false;
  let op = "=", target: Value = criteria;
  if (typeof criteria === "string") {
    const m = /^(<=|>=|<>|<|>|=)?(.*)$/.exec(criteria.trim());
    op = m?.[1] ?? "=";
    const rest = m?.[2] ?? "";
    const n = parseNumberBR(rest);
    target = n !== null ? n : rest;
  }
  if (typeof target === "number") {
    const v = typeof value === "number" ? value : typeof value === "string" ? parseNumberBR(value) : null;
    if (v === null) return op === "<>";
    return op === "=" ? v === target : op === "<>" ? v !== target : op === "<" ? v < target : op === ">" ? v > target : op === "<=" ? v <= target : v >= target;
  }
  const a = toStr(value).toLocaleLowerCase("pt-BR"), b = toStr(target).toLocaleLowerCase("pt-BR");
  if (op === "<>") return a !== b;
  if (op !== "=") return false;
  if (b.includes("*") || b.includes("?")) return new RegExp(`^${b.replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*").replace(/\?/g, ".")}$`).test(a);
  return a === b;
}

function flatten(args: Evaluated[]): Value[] { return args.flatMap((a) => a && typeof a === "object" && "kind" in a ? a.values : [a]); }

function callFn(name: string, args: Node[], ev: (n: Node) => Evaluated): Value {
  const fn = FN_ALIASES[strip(name)];
  if (!fn) return err(ERR.name);
  const scalar = (n: Node): Value => { const v = ev(n); return v && typeof v === "object" && "kind" in v ? (v.values[0] ?? null) : v; };
  const numbersOf = (vals: Evaluated[]) => {
    const out: number[] = [];
    for (const a of vals) {
      if (a && typeof a === "object" && "kind" in a) { for (const v of a.values) { if (isError(v)) return v; if (typeof v === "number") out.push(v); } }
      else { const n = toNum(a as Value); if (isError(n)) return n; out.push(n); }
    }
    return out;
  };
  switch (fn) {
    case "SUM": { const n = numbersOf(args.map(ev)); return isError(n) ? n : n.reduce((s, x) => s + x, 0); }
    case "AVERAGE": { const n = numbersOf(args.map(ev)); if (isError(n)) return n; return n.length ? n.reduce((s, x) => s + x, 0) / n.length : err(ERR.div0); }
    case "MIN": { const n = numbersOf(args.map(ev)); return isError(n) ? n : n.length ? Math.min(...n) : 0; }
    case "MAX": { const n = numbersOf(args.map(ev)); return isError(n) ? n : n.length ? Math.max(...n) : 0; }
    case "COUNT": return flatten(args.map(ev)).filter((v) => typeof v === "number").length;
    case "COUNTA": return flatten(args.map(ev)).filter((v) => v !== null && v !== "").length;
    case "ABS": { const n = toNum(scalar(args[0])); return isError(n) ? n : Math.abs(n); }
    case "ROUND": { const n = toNum(scalar(args[0])); const d = args[1] ? toNum(scalar(args[1])) : 0; if (isError(n)) return n; if (isError(d)) return d; const f = 10 ** Math.trunc(d); return Math.round((n + Number.EPSILON) * f) / f; }
    case "TODAY": { const now = new Date(); return Math.round((Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) - EPOCH) / 86400000); }
    case "IF": {
      if (args.length < 2) return err(ERR.value);
      const c = toBool(scalar(args[0]));
      if (isError(c)) return c;
      return c ? scalar(args[1]) : args[2] ? scalar(args[2]) : false;
    }
    case "COUNTIF": {
      const range = ev(args[0]); const crit = scalar(args[1]);
      const vals = range && typeof range === "object" && "kind" in range ? range.values : [range as Value];
      return vals.filter((v) => matchesCriteria(v, crit)).length;
    }
    case "SUMIF": {
      const range = ev(args[0]); const crit = scalar(args[1]); const sumRange = args[2] ? ev(args[2]) : range;
      const vals = range && typeof range === "object" && "kind" in range ? range.values : [range as Value];
      const sums = sumRange && typeof sumRange === "object" && "kind" in sumRange ? sumRange.values : [sumRange as Value];
      let total = 0;
      vals.forEach((v, i) => { if (matchesCriteria(v, crit)) { const s = sums[i]; if (typeof s === "number") total += s; } });
      return total;
    }
  }
  return err(ERR.name);
}

export function evaluateFormula(src: string, resolve: Resolver): Value {
  let ast: Node;
  try { ast = parse(tokenize(src)); } catch (e) { return isError(e) ? e : err(ERR.value); }
  const ev = (n: Node): Evaluated => {
    switch (n.k) {
      case "lit": return n.v;
      case "ref": {
        const bang = n.v.lastIndexOf("!");
        const tab = bang >= 0 ? n.v.slice(0, bang) : null;
        const ref = bang >= 0 ? n.v.slice(bang + 1) : n.v;
        const r = resolve(tab, ref);
        return Array.isArray(r) ? { kind: "range", values: r } : r;
      }
      case "un": { const v = ev(n.a); const x = toNum(v && typeof v === "object" && "kind" in v ? v.values[0] ?? null : v); return isError(x) ? x : n.op === "-" ? -x : x; }
      case "pct": { const v = ev(n.a); const x = toNum(v as Value); return isError(x) ? x : x / 100; }
      case "fn": return callFn(n.name, n.args, ev);
      case "bin": {
        const one = (e: Evaluated): Value => e && typeof e === "object" && "kind" in e ? (e.values[0] ?? null) : e;
        const a = one(ev(n.a)), b = one(ev(n.b));
        if (isError(a)) return a;
        if (isError(b)) return b;
        if (n.op === "&") return toStr(a) + toStr(b);
        if (["=", "<>", "<", ">", "<=", ">="].includes(n.op)) {
          const bothNum = (typeof a === "number" || a === null) && (typeof b === "number" || b === null);
          const x = bothNum ? (a ?? 0) as number : toStr(a).toLocaleLowerCase("pt-BR");
          const y = bothNum ? (b ?? 0) as number : toStr(b).toLocaleLowerCase("pt-BR");
          return n.op === "=" ? x === y : n.op === "<>" ? x !== y : n.op === "<" ? x < y : n.op === ">" ? x > y : n.op === "<=" ? x <= y : x >= y;
        }
        const x = toNum(a), y = toNum(b);
        if (isError(x)) return x;
        if (isError(y)) return y;
        if (n.op === "+") return x + y;
        if (n.op === "-") return x - y;
        if (n.op === "*") return x * y;
        if (n.op === "/") return y === 0 ? err(ERR.div0) : x / y;
        if (n.op === "^") return x ** y;
        return err(ERR.value);
      }
    }
  };
  const out = ev(ast);
  return out && typeof out === "object" && "kind" in out ? (out.values[0] ?? null) : out;
}

/** Calcula todas as células das abas, com memória e proteção contra referência circular. */
export function computeWorkbook(tabs: SheetTab[]) {
  const cache = new Map<string, Value>();
  const visiting = new Set<string>();
  const byName = new Map(tabs.map((t) => [t.name.toLocaleLowerCase("pt-BR"), t]));
  const valueOf = (tab: SheetTab, key: string): Value => {
    const id = `${tab.id}!${key}`;
    if (cache.has(id)) return cache.get(id)!;
    if (visiting.has(id)) return err(ERR.cycle);
    const cell = tab.cells[key];
    if (!cell || !cell.v.startsWith("=") || cell.v.length < 2) { const v = literalValue(cell); cache.set(id, v); return v; }
    visiting.add(id);
    const v = evaluateFormula(cell.v.slice(1), (tabName, ref) => {
      const target = tabName ? byName.get(tabName.toLocaleLowerCase("pt-BR")) : tab;
      if (!target) return err(ERR.ref);
      if (ref.includes(":")) {
        const [a, b] = ref.split(":").map(parseRef);
        if (!a || !b) return err(ERR.ref);
        const out: Value[] = [];
        const r0 = Math.min(a.r, b.r), r1 = Math.min(Math.max(a.r, b.r), MAX_ROWS - 1), c0 = Math.min(a.c, b.c), c1 = Math.min(Math.max(a.c, b.c), MAX_COLS - 1);
        for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) out.push(valueOf(target, cellKey(c, r)));
        return out;
      }
      const p = parseRef(ref);
      return p ? valueOf(target, cellKey(p.c, p.r)) : err(ERR.ref);
    });
    visiting.delete(id);
    cache.set(id, v);
    return v;
  };
  return { valueOf };
}

// ---------- Exibição ----------
const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const num = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 10 });
const pct = new Intl.NumberFormat("pt-BR", { style: "percent", maximumFractionDigits: 2 });

export function displayValue(value: Value, cell: Cell | undefined): string {
  if (value === null) return "";
  if (isError(value)) return value.code;
  if (typeof value === "boolean") return value ? "VERDADEIRO" : "FALSO";
  if (typeof value === "string") return value;
  const fmt = cell?.fmt && cell.fmt !== "auto" ? cell.fmt : cell ? inferFormat(cell.v) : "auto";
  // Espaço comum no lugar do espaço inseparável do Intl: "R$ 2.450,00".
  if (fmt === "brl") return brl.format(value).replace(/ /g, " ");
  if (fmt === "pct") return pct.format(value).replace(/ /g, " ");
  if (fmt === "date") return serialToDate(value);
  return num.format(value);
}

// ---------- Abas e texto colado ----------
let seq = 0;
export const newId = () => `sh-${Date.now().toString(36)}-${(seq++).toString(36)}`;
export function makeTab(name: string, cells: Record<string, Cell> = {}, extra: Partial<SheetTab> = {}): SheetTab {
  return { id: newId(), name, cells, rows: 50, cols: 10, widths: {}, freeze: true, ...extra };
}

/** Texto copiado do Excel / Google Sheets vem separado por Tab e quebra de linha. */
export function parseTSV(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [], field = "", i = 0, quoted = false;
  const t = text.replace(/\r\n?/g, "\n").replace(/\n$/, "");
  while (i < t.length) {
    const ch = t[i];
    if (quoted) {
      if (ch === '"' && t[i + 1] === '"') { field += '"'; i += 2; continue; }
      if (ch === '"') { quoted = false; i++; continue; }
      field += ch; i++; continue;
    }
    if (ch === '"' && field === "") { quoted = true; i++; continue; }
    if (ch === "\t") { row.push(field); field = ""; i++; continue; }
    if (ch === "\n") { row.push(field); rows.push(row); row = []; field = ""; i++; continue; }
    field += ch; i++;
  }
  row.push(field); rows.push(row);
  return rows;
}
export function toTSV(rows: string[][]): string {
  return rows.map((r) => r.map((f) => /[\t\n"]/.test(f) ? `"${f.replace(/"/g, '""')}"` : f).join("\t")).join("\n");
}

/** CSV: detecta ";" (padrão no Brasil) ou ",". */
export function parseCSV(text: string): string[][] {
  const first = text.split(/\r?\n/)[0] ?? "";
  const sep = (first.match(/;/g)?.length ?? 0) >= (first.match(/,/g)?.length ?? 0) ? ";" : ",";
  return parseTSV(text.replace(/\r\n?/g, "\n").split("\n").map((line) => {
    let out = "", q = false;
    for (const ch of line) { if (ch === '"') q = !q; out += !q && ch === sep ? "\t" : ch; }
    return out;
  }).join("\n"));
}
export function toCSV(rows: string[][]): string {
  return rows.map((r) => r.map((f) => /[;\n"]/.test(f) ? `"${f.replace(/"/g, '""')}"` : f).join(";")).join("\r\n");
}

/** Grade de texto (para exportar): valores calculados ou fórmulas. */
export function tabToRows(tab: SheetTab, show: (key: string) => string): string[][] {
  let maxR = -1, maxC = -1;
  for (const key of Object.keys(tab.cells)) { const p = parseRef(key); if (p && tab.cells[key].v !== "") { maxR = Math.max(maxR, p.r); maxC = Math.max(maxC, p.c); } }
  const rows: string[][] = [];
  for (let r = 0; r <= maxR; r++) { const row: string[] = []; for (let c = 0; c <= maxC; c++) row.push(show(cellKey(c, r))); rows.push(row); }
  return rows;
}

export function rowsToCells(rows: string[][], startC = 0, startR = 0): Record<string, Cell> {
  const cells: Record<string, Cell> = {};
  rows.forEach((row, r) => row.forEach((v, c) => { if (v !== "" && r + startR < MAX_ROWS && c + startC < MAX_COLS) cells[cellKey(c + startC, r + startR)] = { v }; }));
  return cells;
}
