import { MAX_COLS, MAX_ROWS, parseRef, type Cell, type CellBg, type CellFormat, type SheetTab } from "./sheet-engine";

const FORMATS: CellFormat[] = ["auto", "num", "brl", "pct", "date", "text"];
const BGS: CellBg[] = ["green", "blue", "amber", "coral", "paper"];
const MAX_TABS = 30;
const MAX_CELLS_PER_TAB = 20000;
const MAX_CELL_TEXT = 2000;

const rec = (v: unknown): Record<string, unknown> | null => v && typeof v === "object" && !Array.isArray(v) ? v as Record<string, unknown> : null;
const clampInt = (v: unknown, min: number, max: number, fallback: number) => { const n = Math.round(Number(v)); return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback; };

/**
 * Lê a planilha salva sem confiar no formato: o que não estiver certo é descartado,
 * em vez de travar o app. Dados antigos (sem planilha) viram uma planilha vazia.
 */
export function normalizeSheets(value: unknown): { tabs: SheetTab[]; activeTabId: string; financeLink: boolean } {
  const r = rec(value);
  const tabs: SheetTab[] = [];
  const ids = new Set<string>();
  for (const raw of Array.isArray(r?.tabs) ? (r!.tabs as unknown[]).slice(0, MAX_TABS) : []) {
    const t = rec(raw);
    if (!t || typeof t.id !== "string" || !t.id || ids.has(t.id) || typeof t.name !== "string") continue;
    const cells: Record<string, Cell> = {};
    let count = 0;
    for (const [key, c] of Object.entries(rec(t.cells) ?? {})) {
      if (count >= MAX_CELLS_PER_TAB) break;
      const cell = rec(c);
      const p = parseRef(key);
      if (!cell || !p || p.r >= MAX_ROWS || p.c >= MAX_COLS || typeof cell.v !== "string" || cell.v === "") continue;
      const out: Cell = { v: cell.v.slice(0, MAX_CELL_TEXT) };
      if (FORMATS.includes(cell.fmt as CellFormat) && cell.fmt !== "auto") out.fmt = cell.fmt as CellFormat;
      if (cell.b === true) out.b = true;
      if (BGS.includes(cell.bg as CellBg)) out.bg = cell.bg as CellBg;
      cells[key.toUpperCase()] = out;
      count++;
    }
    const widths: Record<string, number> = {};
    for (const [col, w] of Object.entries(rec(t.widths) ?? {})) if (/^[A-Z]{1,2}$/.test(col)) widths[col] = clampInt(w, 40, 480, 110);
    ids.add(t.id);
    tabs.push({ id: t.id, name: t.name.slice(0, 40) || "Planilha", cells, rows: clampInt(t.rows, 10, MAX_ROWS, 50), cols: clampInt(t.cols, 3, MAX_COLS, 10), widths, freeze: t.freeze !== false });
  }
  const active = typeof r?.activeTabId === "string" && ids.has(r.activeTabId) ? r.activeTabId : tabs[0]?.id ?? "";
  return { tabs, activeTabId: active, financeLink: r?.financeLink === true };
}
