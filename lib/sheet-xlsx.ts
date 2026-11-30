import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { cellKey, colIndex, literalValue, makeTab, MAX_COLS, MAX_ROWS, parseRef, type Cell, type CellFormat, type SheetTab, type Value } from "./sheet-engine";

/**
 * Ler e gravar .xlsx sem biblioteca pesada: o arquivo do Excel é um .zip com XML dentro.
 * Gravamos valores, fórmulas (traduzidas para o inglês, como o Excel guarda), negrito e formato R$/%/data.
 */

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const unesc = (s: string) => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n))).replace(/&amp;/g, "&");

const PT_TO_EN: Record<string, string> = { SOMA: "SUM", "MÉDIA": "AVERAGE", MEDIA: "AVERAGE", "MÍNIMO": "MIN", MINIMO: "MIN", "MÁXIMO": "MAX", MAXIMO: "MAX", SE: "IF", "CONT.SE": "COUNTIF", SOMASE: "SUMIF", "CONT.VALORES": "COUNTA", "CONT.NÚM": "COUNT", "CONT.NUM": "COUNT", ARRED: "ROUND", HOJE: "TODAY" };

/** Percorre a fórmula fora das aspas, aplicando `fn` em cada trecho. */
function outsideQuotes(src: string, fn: (part: string) => string) {
  return src.split(/("(?:[^"]|"")*")/).map((part, i) => i % 2 ? part : fn(part)).join("");
}
/** "SOMA(A1;2,5)" → "SUM(A1,2.5)" */
export function formulaToExcel(f: string) {
  return outsideQuotes(f, (p) => p
    .replace(/(\d),(\d)/g, "$1.$2")
    .replace(/;/g, ",")
    .replace(/[A-Za-zÀ-ÿ][A-Za-zÀ-ÿ.]*(?=\()/g, (name) => PT_TO_EN[name.toUpperCase()] ?? name.toUpperCase()));
}
/** Do Excel para o app: "," separa argumentos e "." é decimal; aqui usamos ";" para não confundir. */
export function formulaFromExcel(f: string) {
  return outsideQuotes(f, (p) => p.replace(/,/g, ";"));
}

const sheetSafeName = (name: string, used: Set<string>) => {
  let base = name.replace(/[[\]:*?/\\]/g, " ").trim().slice(0, 31) || "Planilha";
  let n = 2;
  const original = base;
  while (used.has(base.toLowerCase())) base = `${original.slice(0, 28)} ${n++}`;
  used.add(base.toLowerCase());
  return base;
};

export function writeXlsx(tabs: SheetTab[], computed: (tab: SheetTab, key: string) => Value): Uint8Array {
  const used = new Set<string>();
  const names = tabs.map((t) => sheetSafeName(t.name, used));
  const styleOf = (cell: Cell) => cell.fmt === "brl" || (!cell.fmt && /^-?R\$/i.test(cell.v.trim())) ? 1 : cell.fmt === "pct" || (!cell.fmt && /%$/.test(cell.v.trim())) ? 2 : cell.fmt === "date" || (!cell.fmt && /^\d{1,2}\/\d{1,2}\/\d{2,4}$/.test(cell.v.trim())) ? 3 : cell.b ? 4 : 0;
  const sheets = tabs.map((tab) => {
    const byRow = new Map<number, string[]>();
    const keys = Object.keys(tab.cells).map((k) => ({ k, p: parseRef(k) })).filter((x) => x.p && tab.cells[x.k].v !== "").sort((a, b) => a.p!.r - b.p!.r || a.p!.c - b.p!.c);
    for (const { k, p } of keys) {
      const cell = tab.cells[k];
      const s = styleOf(cell);
      const sAttr = s ? ` s="${s}"` : "";
      let xml: string;
      if (cell.v.startsWith("=") && cell.v.length > 1) {
        const v = computed(tab, k);
        const f = `<f>${esc(formulaToExcel(cell.v.slice(1)))}</f>`;
        xml = typeof v === "number" ? `<c r="${k}"${sAttr}>${f}<v>${v}</v></c>` : typeof v === "boolean" ? `<c r="${k}" t="b"${sAttr}>${f}<v>${v ? 1 : 0}</v></c>` : `<c r="${k}" t="str"${sAttr}>${f}<v>${esc(v == null ? "" : String(v))}</v></c>`;
      } else {
        const v = literalValue(cell);
        xml = typeof v === "number" ? `<c r="${k}"${sAttr}><v>${v}</v></c>` : typeof v === "boolean" ? `<c r="${k}" t="b"${sAttr}><v>${v ? 1 : 0}</v></c>` : `<c r="${k}" t="inlineStr"${sAttr}><is><t xml:space="preserve">${esc(String(v ?? ""))}</t></is></c>`;
      }
      const row = byRow.get(p!.r) ?? [];
      row.push(xml);
      byRow.set(p!.r, row);
    }
    const rows = [...byRow.entries()].map(([r, cells]) => `<row r="${r + 1}">${cells.join("")}</row>`).join("");
    const cols = Object.entries(tab.widths).map(([col, w]) => { const i = colIndex(col) + 1; return `<col min="${i}" max="${i}" width="${Math.max(4, Math.round(w / 7))}" customWidth="1"/>`; }).join("");
    const pane = tab.freeze ? `<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>` : "";
    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">${pane}${cols ? `<cols>${cols}</cols>` : ""}<sheetData>${rows}</sheetData></worksheet>`;
  });
  const files: Record<string, Uint8Array> = {
    "[Content_Types].xml": strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${tabs.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join("")}</Types>`),
    "_rels/.rels": strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`),
    "xl/workbook.xml": strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${names.map((n, i) => `<sheet name="${esc(n)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join("")}</sheets></workbook>`),
    "xl/_rels/workbook.xml.rels": strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${tabs.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join("")}<Relationship Id="rId${tabs.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`),
    "xl/styles.xml": strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="1"><numFmt numFmtId="164" formatCode="&quot;R$&quot;\\ #,##0.00"/></numFmts><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="5"><xf/><xf numFmtId="164" applyNumberFormat="1"/><xf numFmtId="10" applyNumberFormat="1"/><xf numFmtId="14" applyNumberFormat="1"/><xf fontId="1" applyFont="1"/></cellXfs></styleSheet>`),
  };
  sheets.forEach((xml, i) => { files[`xl/worksheets/sheet${i + 1}.xml`] = strToU8(xml); });
  return zipSync(files, { level: 6 });
}

const attr = (tag: string, name: string) => new RegExp(`\\s${name}="([^"]*)"`).exec(tag)?.[1];

/** Lê o .xlsx: valores, textos e fórmulas de cada aba (até 2000 linhas × 52 colunas). */
export function readXlsx(data: Uint8Array): SheetTab[] {
  // Só os arquivos de que precisamos; um .xlsx muito grande ou estranho é recusado.
  const files = unzipSync(data, { filter: (f) => f.originalSize < 30_000_000 && /^(xl\/workbook\.xml|xl\/_rels\/workbook\.xml\.rels|xl\/sharedStrings\.xml|xl\/styles\.xml|xl\/worksheets\/[^/]+\.xml)$/.test(f.name) });
  const text = (name: string) => files[name] ? strFromU8(files[name]) : "";
  // Formatos (R$, %, data) vêm do styles.xml: cada célula aponta para um estilo, e o estilo para um formato de número.
  const styles = text("xl/styles.xml");
  const customFmt = new Map<string, string>();
  for (const nf of styles.match(/<numFmt\b[^>]*>/g) ?? []) { const id = attr(nf, "numFmtId"), code = attr(nf, "formatCode"); if (id && code) customFmt.set(id, unesc(code)); }
  const xfBlock = /<cellXfs\b[^>]*>([\s\S]*?)<\/cellXfs>/.exec(styles)?.[1] ?? "";
  const styleFmt: (CellFormat | undefined)[] = (xfBlock.match(/<xf\b[^>]*\/?>/g) ?? []).map((xf) => {
    const id = attr(xf, "numFmtId") ?? "0";
    const n = Number(id);
    const code = customFmt.get(id) ?? "";
    if (/R\$|\[\$R\$/.test(code) || n === 7 || n === 8) return "brl";
    if (n === 9 || n === 10 || /%/.test(code)) return "pct";
    if ((n >= 14 && n <= 17) || n === 22 || /d{1,2}[/.-]m{1,2}|m{1,2}[/.-]d{1,2}|yy/i.test(code)) return "date";
    return undefined;
  });
  const boldXf = new Set<number>();
  const fontsBlock = /<fonts\b[^>]*>([\s\S]*?)<\/fonts>/.exec(styles)?.[1] ?? "";
  const boldFonts = new Set((fontsBlock.match(/<font\b[\s\S]*?<\/font>|<font\b[^>]*\/>/g) ?? []).map((f, i) => /<b\s*\/>|<b\s+val="(1|true)"/.test(f) ? i : -1).filter((i) => i >= 0));
  (xfBlock.match(/<xf\b[^>]*\/?>/g) ?? []).forEach((xf, i) => { if (boldFonts.has(Number(attr(xf, "fontId") ?? -1))) boldXf.add(i); });
  const shared: string[] = [];
  for (const si of text("xl/sharedStrings.xml").match(/<si>[\s\S]*?<\/si>/g) ?? []) {
    shared.push(unesc((si.match(/<t[^>]*>([\s\S]*?)<\/t>/g) ?? []).map((t) => t.replace(/<t[^>]*>|<\/t>/g, "")).join("")));
  }
  const rels = new Map<string, string>();
  for (const rel of text("xl/_rels/workbook.xml.rels").match(/<Relationship\b[^>]*>/g) ?? []) {
    const id = attr(rel, "Id"), target = attr(rel, "Target");
    if (id && target) rels.set(id, target.replace(/^\/?(xl\/)?/, "xl/"));
  }
  const tabs: SheetTab[] = [];
  for (const sheet of (text("xl/workbook.xml").match(/<sheet\b[^>]*>/g) ?? []).slice(0, 30)) {
    const name = unesc(attr(sheet, "name") ?? `Aba ${tabs.length + 1}`);
    const rid = attr(sheet, "r:id");
    const path = rid ? rels.get(rid) : undefined;
    const xml = path ? text(path) : "";
    const cells: Record<string, Cell> = {};
    let maxR = 0, maxC = 0;
    for (const m of xml.matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const head = m[1], body = m[2] ?? "";
      const ref = attr(head, "r");
      const p = ref ? parseRef(ref) : null;
      if (!p || p.r >= MAX_ROWS || p.c >= MAX_COLS) continue;
      const t = attr(head, "t");
      const f = /<f[^>]*>([\s\S]*?)<\/f>/.exec(body)?.[1];
      const v = /<v>([\s\S]*?)<\/v>/.exec(body)?.[1];
      let raw = "";
      if (f) raw = `=${formulaFromExcel(unesc(f))}`;
      else if (t === "s" && v !== undefined) raw = shared[Number(v)] ?? "";
      else if (t === "inlineStr") raw = unesc((body.match(/<t[^>]*>([\s\S]*?)<\/t>/g) ?? []).map((x) => x.replace(/<t[^>]*>|<\/t>/g, "")).join(""));
      else if (t === "b") raw = v === "1" ? "VERDADEIRO" : "FALSO";
      else if (t === "str") raw = unesc(v ?? "");
      else if (v !== undefined) raw = String(Number(v)).replace(".", ",");
      if (raw === "") continue;
      // Texto que pareceria número ou fórmula fica como texto.
      const cell: Cell = { v: raw };
      const s = Number(attr(head, "s") ?? -1);
      if ((t === "s" || t === "inlineStr" || t === "str") && !f) cell.fmt = "text";
      else if (styleFmt[s]) cell.fmt = styleFmt[s];
      if (boldXf.has(s)) cell.b = true;
      cells[cellKey(p.c, p.r)] = cell;
      maxR = Math.max(maxR, p.r + 1); maxC = Math.max(maxC, p.c + 1);
    }
    tabs.push(makeTab(name.slice(0, 40), cells, { rows: Math.max(50, Math.min(MAX_ROWS, maxR + 20)), cols: Math.max(10, Math.min(MAX_COLS, maxC + 2)) }));
  }
  return tabs;
}
