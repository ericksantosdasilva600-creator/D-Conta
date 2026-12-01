/* Aba Planilha (versão web): grade de células feita em HTML, leve e no visual do Dá Conta. */
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useAppData, type AppData, type SheetsData } from "@/lib/app-data";
import { C, SANS, SERIF } from "@/lib/design";
import { toast } from "@/lib/toast";
import { localDateKey } from "@/lib/format";
import {
  BG_COLORS, MAX_COLS, MAX_ROWS, cellKey, colName, computeWorkbook, displayValue, inferFormat, isError, literalValue, makeTab, newId,
  parseCSV, parseTSV, rowsToCells, tabToRows, toCSV, toTSV, type Cell, type CellBg, type CellFormat, type SheetTab, type Value,
} from "@/lib/sheet-engine";
import { FINANCE_TAB_ID, TEMPLATES, financeTab } from "@/lib/sheet-templates";
import { readXlsx, writeXlsx } from "@/lib/sheet-xlsx";

type Pos = { c: number; r: number };
type Icon = React.ComponentProps<typeof MaterialCommunityIcons>["name"];
const ROW_H = 30;
const HEAD_H = 28;
const NUM_W = 44;
const DEFAULT_W = 110;
const BG_LABELS: Record<CellBg, string> = { green: "Verde", blue: "Azul", amber: "Âmbar", coral: "Coral", paper: "Papel" };

export function Spreadsheet() {
  const { data, updateData } = useAppData();
  const sheets = data.sheets;
  const financeView = useMemo(() => sheets.financeLink ? financeTab(data.transactions) : null, [sheets.financeLink, data.transactions]);
  const allTabs = useMemo(() => financeView ? [...sheets.tabs, financeView] : sheets.tabs, [sheets.tabs, financeView]);
  const activeId = allTabs.some((t) => t.id === sheets.activeTabId) ? sheets.activeTabId : allTabs[0]?.id ?? "";
  const tab = allTabs.find((t) => t.id === activeId) ?? null;
  const readOnly = tab?.id === FINANCE_TAB_ID;
  const workbook = useMemo(() => computeWorkbook(allTabs), [allTabs]);

  // Desfazer / refazer: fotos da planilha antes de cada mudança.
  const undo = useRef<SheetsData[]>([]);
  const redo = useRef<SheetsData[]>([]);
  const setSheets = useCallback((fn: (s: SheetsData) => SheetsData, record = true) => {
    updateData((c: AppData) => {
      const next = fn(c.sheets);
      if (next === c.sheets) return c;
      if (record) { undo.current = [...undo.current.slice(-40), c.sheets]; redo.current = []; }
      return { ...c, sheets: next };
    });
  }, [updateData]);
  const updateTab = useCallback((id: string, fn: (t: SheetTab) => SheetTab) => setSheets((s) => {
    let changed = false;
    const tabs = s.tabs.map((t) => { if (t.id !== id) return t; const n = fn(t); if (n !== t) changed = true; return n; });
    return changed ? { ...s, tabs } : s;
  }), [setSheets]);
  const doUndo = () => { const prev = undo.current.pop(); if (!prev) return; updateData((c) => { redo.current.push(c.sheets); return { ...c, sheets: prev }; }); };
  const doRedo = () => { const next = redo.current.pop(); if (!next) return; updateData((c) => { undo.current.push(c.sheets); return { ...c, sheets: next }; }); };

  const [anchor, setAnchor] = useState<Pos>({ c: 0, r: 0 });
  const [focus, setFocus] = useState<Pos>({ c: 0, r: 0 });
  const [editing, setEditing] = useState<{ text: string; viaBar: boolean } | null>(null);
  const [zoom, setZoom] = useState(1);
  const [panel, setPanel] = useState<null | "templates" | "rename" | "delete">(null);
  const [renameText, setRenameText] = useState("");
  const gridRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const clip = useRef<{ text: string; rows: (Cell | undefined)[][] } | null>(null);
  const [scrollTop, setScrollTop] = useState(0);
  const [viewH, setViewH] = useState(480);
  const [narrow, setNarrow] = useState(typeof window !== "undefined" && window.innerWidth < 700);

  useEffect(() => { const on = () => setNarrow(window.innerWidth < 700); window.addEventListener("resize", on); return () => window.removeEventListener("resize", on); }, []);
  // Ao trocar de aba, volta para A1 (ajuste feito durante a renderização, sem efeito extra).
  const [shownTab, setShownTab] = useState(activeId);
  if (shownTab !== activeId) { setShownTab(activeId); setAnchor({ c: 0, r: 0 }); setFocus({ c: 0, r: 0 }); setEditing(null); }

  const rowH = Math.round(ROW_H * zoom);
  const fontSize = Math.round(13 * zoom);
  const sel = { c0: Math.min(anchor.c, focus.c), c1: Math.max(anchor.c, focus.c), r0: Math.min(anchor.r, focus.r), r1: Math.max(anchor.r, focus.r) };
  const focusKey = cellKey(focus.c, focus.r);
  const focusCell = tab?.cells[focusKey];

  // ---------- Criar e organizar abas ----------
  const addTab = (t: SheetTab) => setSheets((s) => {
    const names = new Set(s.tabs.map((x) => x.name.toLocaleLowerCase("pt-BR")));
    let name = t.name, n = 2;
    while (names.has(name.toLocaleLowerCase("pt-BR"))) name = `${t.name} ${n++}`;
    return { ...s, tabs: [...s.tabs, { ...t, name }], activeTabId: t.id };
  });
  const monthName = () => { const m = new Date().toLocaleDateString("pt-BR", { month: "long" }); return m.charAt(0).toUpperCase() + m.slice(1); };
  const setActive = (id: string) => setSheets((s) => ({ ...s, activeTabId: id }), false);

  // ---------- Edição ----------
  const commit = (text: string, at: Pos = focus) => {
    if (!tab || readOnly) return;
    const key = cellKey(at.c, at.r);
    updateTab(tab.id, (t) => {
      const prev = t.cells[key];
      // Nada mudou (ex.: Enter e depois a saída do campo): não grava de novo, senão o Desfazer perde o passo.
      if ((prev?.v ?? "") === text) return t;
      const cells = { ...t.cells };
      if (text === "" && !prev?.b && !prev?.bg) delete cells[key];
      else {
        const fmt: CellFormat | undefined = prev?.fmt && prev.fmt !== "auto" ? prev.fmt : (() => { const f = inferFormat(text); return f === "auto" ? undefined : f; })();
        cells[key] = { ...prev, v: text, ...(fmt ? { fmt } : {}) };
      }
      return { ...t, cells };
    });
  };

  const move = (dc: number, dr: number, extend = false) => {
    if (!tab) return;
    const next = { c: Math.min(tab.cols - 1, Math.max(0, focus.c + dc)), r: Math.min(tab.rows - 1, Math.max(0, focus.r + dr)) };
    setFocus(next);
    if (!extend) setAnchor(next);
    // Mantém a célula visível ao andar com o teclado.
    const el = scrollRef.current;
    if (el) {
      const top = next.r * rowH, bottom = top + rowH + HEAD_H + (tab.freeze ? rowH : 0);
      if (top < el.scrollTop) el.scrollTop = top;
      else if (bottom > el.scrollTop + el.clientHeight) el.scrollTop = bottom - el.clientHeight;
    }
  };

  const startEdit = (text?: string) => {
    if (readOnly) { toast("Esta aba mostra os lançamentos de Finanças e não pode ser editada.", "lock-outline"); return; }
    setEditing({ text: text ?? focusCell?.v ?? "", viaBar: false });
  };
  const finishEdit = (dc: number, dr: number) => {
    if (!editing) return;
    commit(editing.text);
    setEditing(null);
    move(dc, dr);
    gridRef.current?.focus();
  };

  const forSelection = (fn: (cell: Cell | undefined, key: string) => Cell | undefined) => {
    if (!tab || readOnly) return;
    updateTab(tab.id, (t) => {
      const cells = { ...t.cells };
      for (let r = sel.r0; r <= sel.r1; r++) for (let c = sel.c0; c <= sel.c1; c++) {
        const key = cellKey(c, r);
        const out = fn(cells[key], key);
        if (!out || (out.v === "" && !out.b && !out.bg && (!out.fmt || out.fmt === "auto"))) delete cells[key]; else cells[key] = out;
      }
      return { ...t, cells };
    });
  };
  const clearSelection = () => forSelection((cell) => cell ? { ...cell, v: "" } : undefined);
  const toggleBold = () => { const on = !focusCell?.b; forSelection((cell) => ({ v: "", ...cell, b: on || undefined })); };
  const setFormat = (fmt: CellFormat) => forSelection((cell) => ({ v: "", ...cell, fmt: fmt === "auto" ? undefined : fmt }));
  const setBg = (bg: CellBg | null) => forSelection((cell) => ({ v: "", ...cell, bg: bg ?? undefined }));
  const colWidth = (t: SheetTab, c: number) => t.widths[colName(c)] ?? DEFAULT_W;
  const setWidth = (c: number, w: number) => tab && !readOnly && updateTab(tab.id, (t) => ({ ...t, widths: { ...t.widths, [colName(c)]: Math.max(40, Math.min(480, Math.round(w))) } }));

  // ---------- Teclado ----------
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (!tab || editing) return;
    const mod = e.ctrlKey || e.metaKey;
    if (mod && e.key.toLowerCase() === "z") { e.preventDefault(); if (e.shiftKey) doRedo(); else doUndo(); return; }
    if (mod && e.key.toLowerCase() === "y") { e.preventDefault(); doRedo(); return; }
    if (mod && e.key.toLowerCase() === "b") { e.preventDefault(); toggleBold(); return; }
    if (mod) return; // copiar/colar chegam pelos eventos copy/paste
    switch (e.key) {
      case "ArrowUp": e.preventDefault(); move(0, -1, e.shiftKey); return;
      case "ArrowDown": e.preventDefault(); move(0, 1, e.shiftKey); return;
      case "ArrowLeft": e.preventDefault(); move(-1, 0, e.shiftKey); return;
      case "ArrowRight": e.preventDefault(); move(1, 0, e.shiftKey); return;
      case "Tab": e.preventDefault(); move(e.shiftKey ? -1 : 1, 0); return;
      case "Enter": e.preventDefault(); if (e.shiftKey) move(0, -1); else startEdit(); return;
      case "F2": e.preventDefault(); startEdit(); return;
      case "Delete": case "Backspace": e.preventDefault(); clearSelection(); return;
    }
    if (e.key.length === 1 && !e.altKey) { e.preventDefault(); startEdit(e.key); }
  };

  // ---------- Copiar e colar (também do Excel e do Google Sheets) ----------
  const onCopy = (e: React.ClipboardEvent) => {
    if (!tab || editing) return;
    e.preventDefault();
    const rows: (Cell | undefined)[][] = [];
    const text: string[][] = [];
    for (let r = sel.r0; r <= sel.r1; r++) {
      const row: (Cell | undefined)[] = [], trow: string[] = [];
      for (let c = sel.c0; c <= sel.c1; c++) { const key = cellKey(c, r); row.push(tab.cells[key]); trow.push(displayValue(workbook.valueOf(tab, key), tab.cells[key])); }
      rows.push(row); text.push(trow);
    }
    const tsv = toTSV(text);
    clip.current = { text: tsv, rows };
    e.clipboardData.setData("text/plain", tsv);
  };
  const onPaste = (e: React.ClipboardEvent) => {
    if (!tab || editing || readOnly) return;
    e.preventDefault();
    const text = e.clipboardData.getData("text/plain");
    if (!text) return;
    const internal = clip.current && clip.current.text === text ? clip.current.rows : null;
    const rows = internal ? null : parseTSV(text);
    const h = internal ? internal.length : rows!.length;
    const w = internal ? Math.max(...internal.map((r) => r.length)) : Math.max(...rows!.map((r) => r.length));
    updateTab(tab.id, (t) => {
      const cells = { ...t.cells };
      for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) {
        const tr = focus.r + r, tc = focus.c + c;
        if (tr >= MAX_ROWS || tc >= MAX_COLS) continue;
        const key = cellKey(tc, tr);
        if (internal) { const src = internal[r]?.[c]; if (src) cells[key] = { ...src }; else delete cells[key]; }
        else { const v = rows![r]?.[c] ?? ""; if (v === "") delete cells[key]; else { const f = inferFormat(v); cells[key] = f === "auto" ? { v } : { v, fmt: f }; } }
      }
      return { ...t, cells, rows: Math.max(t.rows, Math.min(MAX_ROWS, focus.r + h + 5)), cols: Math.max(t.cols, Math.min(MAX_COLS, focus.c + w)) };
    });
    setAnchor(focus);
    setFocus({ c: Math.min(MAX_COLS - 1, focus.c + w - 1), r: Math.min(MAX_ROWS - 1, focus.r + h - 1) });
    toast(`Colado: ${h} × ${w}`);
  };

  // ---------- Seleção com mouse/dedo e largura de coluna ----------
  const dragging = useRef(false);
  const lastTap = useRef<{ key: string; at: number }>({ key: "", at: 0 });
  const onCellDown = (pos: Pos, e: React.PointerEvent) => {
    if (editing) { commit(editing.text); setEditing(null); }
    const key = cellKey(pos.c, pos.r);
    const now = Date.now();
    const again = lastTap.current.key === key && now - lastTap.current.at < 450;
    lastTap.current = { key, at: now };
    if (e.shiftKey) setFocus(pos); else { setAnchor(pos); setFocus(pos); }
    dragging.current = e.pointerType === "mouse";
    gridRef.current?.focus({ preventScroll: true });
    // Segundo toque na mesma célula (celular) ou clique duplo abre a edição.
    if (again) { e.preventDefault(); setTimeout(() => startEdit(), 0); }
  };
  const onCellEnter = (pos: Pos) => { if (dragging.current) setFocus(pos); };
  useEffect(() => { const up = () => { dragging.current = false; }; window.addEventListener("pointerup", up); return () => window.removeEventListener("pointerup", up); }, []);
  const resizing = useRef<{ c: number; x: number; w: number } | null>(null);
  const onResizeDown = (c: number, e: React.PointerEvent) => {
    if (!tab || readOnly) return;
    e.preventDefault(); e.stopPropagation();
    resizing.current = { c, x: e.clientX, w: colWidth(tab, c) };
    const moveFn = (ev: PointerEvent) => { const r = resizing.current; if (r) setWidth(r.c, r.w + (ev.clientX - r.x) / zoom); };
    const upFn = () => { resizing.current = null; window.removeEventListener("pointermove", moveFn); window.removeEventListener("pointerup", upFn); };
    window.addEventListener("pointermove", moveFn);
    window.addEventListener("pointerup", upFn);
  };

  // ---------- Importar e exportar ----------
  const download = (bytes: BlobPart, name: string, type: string) => {
    const url = URL.createObjectURL(new Blob([bytes], { type }));
    const a = document.createElement("a");
    a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  };
  const fileBase = () => `da-conta-planilha-${localDateKey()}`;
  const exportXlsx = async () => {
    try {
      download(writeXlsx(allTabs, (t, k) => workbook.valueOf(t, k)) as BlobPart, `${fileBase()}.xlsx`, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
      toast("Arquivo .xlsx salvo. Abre no Excel e no Google Sheets.", "download");
    } catch { toast("Não foi possível gerar o arquivo. Tente de novo.", "alert-circle-outline"); }
  };
  const exportCsv = () => {
    if (!tab) return;
    // "﻿" faz o Excel abrir os acentos certos.
    download("﻿" + toCSV(tabToRows(tab, (k) => { const v = workbook.valueOf(tab, k); return typeof v === "number" ? String(v).replace(".", ",") : displayValue(v, tab.cells[k]); })), `${fileBase()}-${tab.name}.csv`, "text/csv;charset=utf-8");
    toast("Aba salva em .csv (separado por ponto e vírgula).", "download");
  };
  const onImport = async (file: File) => {
    if (file.size > 15_000_000) { toast("Arquivo grande demais (máximo 15 MB).", "alert-circle-outline"); return; }
    try {
      if (/\.csv$|\.txt$/i.test(file.name)) {
        const rows = parseCSV(await file.text());
        addTab(makeTab(file.name.replace(/\.[^.]+$/, "").slice(0, 40) || "Importada", rowsToCells(rows), { rows: Math.max(50, Math.min(MAX_ROWS, rows.length + 20)), cols: Math.max(10, Math.min(MAX_COLS, Math.max(...rows.map((r) => r.length)) + 2)) }));
        toast(`Importado: ${rows.length} linhas.`, "file-import-outline");
      } else if (/\.xlsx$/i.test(file.name)) {
        const tabs = readXlsx(new Uint8Array(await file.arrayBuffer()));
        if (!tabs.length) { toast("Não achei abas nesse arquivo.", "alert-circle-outline"); return; }
        tabs.forEach(addTab);
        toast(`Importado: ${tabs.length} ${tabs.length === 1 ? "aba" : "abas"}.`, "file-import-outline");
      } else toast("Use um arquivo .xlsx ou .csv.", "alert-circle-outline");
    } catch { toast("Não consegui ler esse arquivo. Ele está corrompido ou protegido por senha?", "alert-circle-outline"); }
  };

  // ---------- Medidas da área visível (para desenhar só as linhas que aparecem) ----------
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setViewH(el.clientHeight));
    ro.observe(el);
    return () => ro.disconnect();
  }, [tab?.id]);

  // ---------- Sem planilha ainda: escolher um modelo ----------
  if (!tab || panel === "templates") {
    return <div style={S.empty}>
      <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
        <h2 style={S.h2}>{tab ? "Nova aba" : "Comece por um modelo"}</h2>
        <p style={S.muted}>Do jeito do Excel: células, fórmulas como =SOMA(A1:A10) e várias abas. Fica salvo neste aparelho.</p>
      </div>
      <div style={S.templateGrid}>
        <TemplateCard icon="file-outline" name="Planilha em branco" detail="Células vazias, você monta do zero" onPress={() => { addTab(makeTab(monthName())); setPanel(null); }} />
        {TEMPLATES.map((t) => <TemplateCard key={t.id} icon={t.icon as Icon} name={t.name} detail={t.detail} onPress={() => { addTab(t.make()); setPanel(null); }} />)}
        <TemplateCard icon="file-import-outline" name="Importar arquivo" detail=".xlsx do Excel ou .csv" onPress={() => fileRef.current?.click()} />
      </div>
      {tab ? <button style={S.linkBtn} onClick={() => setPanel(null)}>Voltar para a planilha</button> : null}
      <input ref={fileRef} type="file" accept=".xlsx,.csv,.txt" style={{ display: "none" }} onChange={(e) => { const f = e.target.files?.[0]; if (f) { void onImport(f); setPanel(null); } e.target.value = ""; }} />
    </div>;
  }

  // ---------- Grade ----------
  const freeze = tab.freeze;
  const first = Math.max(freeze ? 1 : 0, Math.floor(scrollTop / rowH) - 8);
  const last = Math.min(tab.rows - 1, Math.ceil((scrollTop + viewH) / rowH) + 8);
  const cols = Array.from({ length: tab.cols }, (_, c) => c);
  const totalW = NUM_W + cols.reduce((s, c) => s + colWidth(tab, c) * zoom, 0);
  const isNumeric = (v: Value) => typeof v === "number";
  const numericEdit = (() => { const v = literalValue(focusCell); return typeof v === "number" || focusCell?.fmt === "brl" || focusCell?.fmt === "pct" || focusCell?.fmt === "num"; })();

  const renderRow = (r: number, sticky: boolean) => <tr key={r} style={{ height: rowH }}>
    <th style={{ ...S.rowHead, height: rowH, ...(sticky ? { position: "sticky", top: HEAD_H, zIndex: 3 } : null), ...(r >= sel.r0 && r <= sel.r1 ? S.headOn : null) }}>{r + 1}</th>
    {cols.map((c) => {
      const key = cellKey(c, r);
      const cell = tab.cells[key];
      const value = cell ? workbook.valueOf(tab, key) : null;
      const inSel = c >= sel.c0 && c <= sel.c1 && r >= sel.r0 && r <= sel.r1;
      const isFocus = c === focus.c && r === focus.r;
      const err = isError(value);
      const style: React.CSSProperties = {
        ...S.cell, height: rowH, fontSize, fontWeight: cell?.b ? 700 : 400,
        background: inSel && !isFocus ? "rgba(52,120,169,.12)" : cell?.bg ? BG_COLORS[cell.bg] : C.surface,
        textAlign: err ? "center" : isNumeric(value) && cell?.fmt !== "text" ? "right" : "left",
        color: err ? C.coralText : C.ink,
        ...(sticky ? { position: "sticky", top: HEAD_H, zIndex: 2, borderBottom: `2px solid ${C.line}` } : null),
        ...(isFocus ? { outline: `2px solid ${C.blue}`, outlineOffset: -2 } : null),
      };
      if (isFocus && editing && !editing.viaBar) {
        return <td key={key} style={{ ...style, padding: 0 }}>
          <input autoFocus value={editing.text} inputMode={numericEdit ? "decimal" : "text"} aria-label={`Editar ${key}`}
            onChange={(e) => setEditing({ text: e.target.value, viaBar: false })}
            onKeyDown={(e) => {
              if (e.key === "Enter") { e.preventDefault(); finishEdit(0, e.shiftKey ? -1 : 1); }
              else if (e.key === "Tab") { e.preventDefault(); finishEdit(e.shiftKey ? -1 : 1, 0); }
              else if (e.key === "Escape") { e.preventDefault(); setEditing(null); gridRef.current?.focus(); }
            }}
            onBlur={() => { if (editing) { commit(editing.text); setEditing(null); } }}
            style={{ ...S.cellInput, fontSize, height: rowH }} />
        </td>;
      }
      return <td key={key} style={style} onPointerDown={(e) => onCellDown({ c, r }, e)} onPointerEnter={() => onCellEnter({ c, r })} onDoubleClick={() => startEdit()}>{displayValue(value, cell)}</td>;
    })}
  </tr>;

  const formulaText = editing ? editing.text : focusCell?.v ?? "";
  return <div style={S.wrap}>
    {/* Barra de fórmulas: mostra e edita o conteúdo da célula escolhida. */}
    <div style={S.bar}>
      <div style={S.nameBox} aria-label="Célula selecionada">{sel.c0 === sel.c1 && sel.r0 === sel.r1 ? focusKey : `${cellKey(sel.c0, sel.r0)}:${cellKey(sel.c1, sel.r1)}`}</div>
      <span style={S.fx} aria-hidden="true">fx</span>
      <input style={S.barInput} value={formulaText} readOnly={readOnly} aria-label="Conteúdo ou fórmula da célula" placeholder={readOnly ? "Aba só de leitura" : "Digite um valor ou uma fórmula, como =SOMA(B2:B10)"}
        inputMode={numericEdit ? "decimal" : "text"}
        onFocus={() => { if (!readOnly && !editing) setEditing({ text: focusCell?.v ?? "", viaBar: true }); }}
        onChange={(e) => setEditing({ text: e.target.value, viaBar: true })}
        onKeyDown={(e) => {
          if (e.key === "Enter") { e.preventDefault(); finishEdit(0, 1); }
          else if (e.key === "Escape") { e.preventDefault(); setEditing(null); gridRef.current?.focus(); }
        }}
        onBlur={() => { if (editing?.viaBar) { commit(editing.text); setEditing(null); } }} />
    </div>

    {/* Ferramentas */}
    <div style={{ ...S.tools, ...(narrow ? { flexWrap: "nowrap", overflowX: "auto", paddingBottom: 4, WebkitOverflowScrolling: "touch" } : null) }} role="toolbar" aria-label="Formatação">
      <Tool icon="undo" label="Desfazer (Ctrl+Z)" onPress={doUndo} />
      <Tool icon="redo" label="Refazer (Ctrl+Y)" onPress={doRedo} />
      <Sep />
      <Tool icon="format-bold" label="Negrito (Ctrl+B)" on={!!focusCell?.b} onPress={toggleBold} disabled={readOnly} />
      <Tool text="R$" label="Moeda (R$)" on={focusCell?.fmt === "brl"} onPress={() => setFormat(focusCell?.fmt === "brl" ? "auto" : "brl")} disabled={readOnly} />
      <Tool text="%" label="Porcentagem" on={focusCell?.fmt === "pct"} onPress={() => setFormat(focusCell?.fmt === "pct" ? "auto" : "pct")} disabled={readOnly} />
      <Tool icon="calendar-month-outline" label="Data" on={focusCell?.fmt === "date"} onPress={() => setFormat(focusCell?.fmt === "date" ? "auto" : "date")} disabled={readOnly} />
      <Tool icon="format-text" label="Texto (não calcula)" on={focusCell?.fmt === "text"} onPress={() => setFormat(focusCell?.fmt === "text" ? "auto" : "text")} disabled={readOnly} />
      <Sep />
      {(Object.keys(BG_COLORS) as CellBg[]).map((bg) => <button key={bg} title={`Fundo ${BG_LABELS[bg]}`} aria-label={`Cor de fundo ${BG_LABELS[bg]}`} disabled={readOnly} onClick={() => setBg(bg)}
        style={{ ...S.swatch, background: BG_COLORS[bg], outline: focusCell?.bg === bg ? `2px solid ${C.ink}` : "none" }} />)}
      <Tool icon="format-color-marker-cancel" label="Sem cor de fundo" onPress={() => setBg(null)} disabled={readOnly} />
      <Sep />
      <Tool icon="arrow-collapse-horizontal" label="Coluna mais estreita" onPress={() => setWidth(focus.c, colWidth(tab, focus.c) - 20)} disabled={readOnly} />
      <Tool icon="arrow-expand-horizontal" label="Coluna mais larga" onPress={() => setWidth(focus.c, colWidth(tab, focus.c) + 20)} disabled={readOnly} />
      <Tool icon={freeze ? "pin" : "pin-outline"} label={freeze ? "Soltar a primeira linha" : "Congelar a primeira linha"} on={freeze} onPress={() => !readOnly && updateTab(tab.id, (t) => ({ ...t, freeze: !t.freeze }))} disabled={readOnly} />
      <Sep />
      <Tool icon="magnify-minus-outline" label="Diminuir zoom" onPress={() => setZoom((z) => Math.max(0.7, +(z - 0.1).toFixed(1)))} />
      <span style={S.zoomText}>{Math.round(zoom * 100)}%</span>
      <Tool icon="magnify-plus-outline" label="Aumentar zoom" onPress={() => setZoom((z) => Math.min(1.6, +(z + 0.1).toFixed(1)))} />
      <Sep />
      <Tool icon="file-import-outline" label="Importar .xlsx ou .csv" text={narrow ? undefined : "Importar"} onPress={() => fileRef.current?.click()} />
      <Tool icon="microsoft-excel" label="Salvar como .xlsx (todas as abas)" text={narrow ? undefined : ".xlsx"} onPress={() => void exportXlsx()} />
      <Tool icon="file-delimited-outline" label="Salvar esta aba como .csv" text={narrow ? undefined : ".csv"} onPress={exportCsv} />
    </div>

    {/* A grade */}
    <div ref={gridRef} tabIndex={0} role="grid" aria-label={`Planilha ${tab.name}`} aria-rowcount={tab.rows} aria-colcount={tab.cols}
      onKeyDown={onKeyDown} onCopy={onCopy} onPaste={onPaste} style={S.gridFocus}>
      <div ref={scrollRef} style={S.scroll} onScroll={(e) => setScrollTop((e.target as HTMLDivElement).scrollTop)}>
        <table style={{ ...S.table, width: totalW }}>
          <colgroup><col style={{ width: NUM_W }} />{cols.map((c) => <col key={c} style={{ width: colWidth(tab, c) * zoom }} />)}</colgroup>
          <thead>
            <tr style={{ height: HEAD_H }}>
              <th style={{ ...S.corner }} aria-label="Canto" />
              {cols.map((c) => <th key={c} style={{ ...S.colHead, ...(c >= sel.c0 && c <= sel.c1 ? S.headOn : null) }} onPointerDown={(e) => { if ((e.target as HTMLElement).dataset.resize) return; setAnchor({ c, r: 0 }); setFocus({ c, r: tab.rows - 1 }); }}>
                {colName(c)}
                <span data-resize="1" title="Arraste para mudar a largura" onPointerDown={(e) => onResizeDown(c, e)} style={S.resize} />
              </th>)}
            </tr>
          </thead>
          <tbody>
            {freeze ? renderRow(0, true) : null}
            {first > (freeze ? 1 : 0) ? <tr style={{ height: (first - (freeze ? 1 : 0)) * rowH }}><td colSpan={tab.cols + 1} /></tr> : null}
            {Array.from({ length: Math.max(0, last - first + 1) }, (_, i) => renderRow(first + i, false))}
            {last < tab.rows - 1 ? <tr style={{ height: (tab.rows - 1 - last) * rowH }}><td colSpan={tab.cols + 1} /></tr> : null}
          </tbody>
        </table>
        <div style={S.moreRow}>
          {tab.rows < MAX_ROWS && !readOnly ? <button style={S.linkBtn} onClick={() => updateTab(tab.id, (t) => ({ ...t, rows: Math.min(MAX_ROWS, t.rows + 50) }))}>+ 50 linhas</button> : null}
          {tab.cols < MAX_COLS && !readOnly ? <button style={S.linkBtn} onClick={() => updateTab(tab.id, (t) => ({ ...t, cols: Math.min(MAX_COLS, t.cols + 1) }))}>+ 1 coluna</button> : null}
          <span style={S.muted}>{narrow ? "Toque duas vezes na célula para editar." : "Clique duas vezes ou comece a digitar. Enter desce, Tab vai para o lado."}</span>
        </div>
      </div>
    </div>

    {/* Abas da planilha */}
    <div style={S.tabsRow} role="tablist" aria-label="Abas da planilha">
      {allTabs.map((t) => {
        const on = t.id === tab.id;
        return <button key={t.id} role="tab" aria-selected={on} onClick={() => setActive(t.id)} style={{ ...S.sheetTab, ...(on ? S.sheetTabOn : null) }}>
          {t.id === FINANCE_TAB_ID ? <MaterialCommunityIcons name="lock-outline" size={13} color={on ? "#FFFFFF" : C.muted} /> : null} {t.name}
        </button>;
      })}
      <button style={S.sheetAdd} aria-label="Nova aba" title="Nova aba" onClick={() => setPanel("templates")}><MaterialCommunityIcons name="plus" size={17} color={C.greenDark} /></button>
      <span style={{ flex: 1 }} />
      {!readOnly ? <>
        <button style={S.linkBtn} onClick={() => { setRenameText(tab.name); setPanel("rename"); }}>Renomear</button>
        <button style={S.linkBtn} onClick={() => addTab({ ...tab, id: newId(), name: `${tab.name} (cópia)`, cells: { ...tab.cells }, widths: { ...tab.widths } })}>Duplicar</button>
        <button style={{ ...S.linkBtn, color: C.coralText }} onClick={() => setPanel("delete")}>Excluir</button>
      </> : null}
    </div>

    {panel === "rename" ? <div style={S.inline}>
      <label style={S.muted} htmlFor="sheet-rename">Novo nome da aba</label>
      <input id="sheet-rename" style={S.textInput} value={renameText} maxLength={40} autoFocus onChange={(e) => setRenameText(e.target.value)}
        onKeyDown={(e) => { if (e.key === "Enter") { const n = renameText.trim(); if (n) updateTab(tab.id, (t) => ({ ...t, name: n })); setPanel(null); } }} />
      <button style={S.primary} onClick={() => { const n = renameText.trim(); if (n) updateTab(tab.id, (t) => ({ ...t, name: n })); setPanel(null); }}>Salvar</button>
      <button style={S.linkBtn} onClick={() => setPanel(null)}>Cancelar</button>
    </div> : null}
    {panel === "delete" ? <div style={{ ...S.inline, borderColor: C.coral }}>
      <span style={{ ...S.muted, color: C.ink }}>Excluir a aba “{tab.name}”? Dá para desfazer logo depois com Ctrl+Z ou o botão Desfazer.</span>
      <button style={{ ...S.primary, background: C.coralText }} onClick={() => { setSheets((s) => { const tabs = s.tabs.filter((t) => t.id !== tab.id); return { ...s, tabs, activeTabId: tabs[0]?.id ?? "" }; }); setPanel(null); toast("Aba excluída.", "delete-outline"); }}>Excluir</button>
      <button style={S.linkBtn} onClick={() => setPanel(null)}>Cancelar</button>
    </div> : null}

    <label style={S.financeRow}>
      <input type="checkbox" checked={sheets.financeLink} onChange={(e) => setSheets((s) => ({ ...s, financeLink: e.target.checked }))} />
      <span><b>Mostrar meus lançamentos de Finanças</b> numa aba só de leitura. A planilha nunca muda o que está em Finanças.</span>
    </label>
    <input ref={fileRef} type="file" accept=".xlsx,.csv,.txt" style={{ display: "none" }} onChange={(e) => { const f = e.target.files?.[0]; if (f) void onImport(f); e.target.value = ""; }} />
  </div>;
}

function Tool({ icon, text, label, onPress, on, disabled }: { icon?: Icon; text?: string; label: string; onPress: () => void; on?: boolean; disabled?: boolean }) {
  return <button type="button" title={label} aria-label={label} aria-pressed={on} disabled={disabled} onClick={onPress}
    style={{ ...S.tool, ...(on ? S.toolOn : null), opacity: disabled ? 0.4 : 1, cursor: disabled ? "default" : "pointer" }}>
    {icon ? <MaterialCommunityIcons name={icon} size={18} color={on ? "#FFFFFF" : C.ink} /> : null}
    {text ? <span style={{ fontWeight: 800, fontSize: 13, color: on ? "#FFFFFF" : C.ink }}>{text}</span> : null}
  </button>;
}
const Sep = () => <span aria-hidden="true" style={{ width: 1, alignSelf: "stretch", background: C.line, margin: "4px 2px" }} />;

function TemplateCard({ icon, name, detail, onPress }: { icon: Icon; name: string; detail: string; onPress: () => void }) {
  return <button type="button" onClick={onPress} style={S.templateCard}>
    <span style={S.templateIcon}><MaterialCommunityIcons name={icon} size={22} color={C.blueText} /></span>
    <span style={{ display: "flex", flexDirection: "column", gap: 2, textAlign: "left" }}>
      <span style={{ fontWeight: 800, fontSize: 15, color: C.ink }}>{name}</span>
      <span style={{ fontSize: 12.5, color: C.muted, lineHeight: 1.4 }}>{detail}</span>
    </span>
  </button>;
}

const S: Record<string, React.CSSProperties> = {
  wrap: { display: "flex", flexDirection: "column", gap: 10, fontFamily: SANS, color: C.ink, minWidth: 0, flex: 1 },
  bar: { display: "flex", alignItems: "center", gap: 8, background: C.surface, border: `1px solid ${C.line}`, borderRadius: 12, padding: "6px 8px" },
  nameBox: { minWidth: 58, fontWeight: 800, fontSize: 13, color: C.blueText, fontVariantNumeric: "tabular-nums" },
  fx: { fontFamily: SERIF, fontStyle: "italic", color: C.muted, fontSize: 14 },
  barInput: { flex: 1, minWidth: 0, border: "none", outline: "none", background: "transparent", fontSize: 14, color: C.ink, fontFamily: SANS, padding: "6px 4px" },
  tools: { display: "flex", flexWrap: "wrap", alignItems: "center", gap: 4 },
  tool: { minWidth: 36, height: 36, padding: "0 8px", flex: "none", display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 5, borderRadius: 10, border: `1px solid ${C.line}`, background: C.surface, fontFamily: SANS },
  toolOn: { background: C.blueText, borderColor: C.blueText },
  swatch: { flex: "none", width: 24, height: 24, borderRadius: 7, border: `1px solid ${C.line}`, cursor: "pointer", outlineOffset: 1 },
  zoomText: { fontSize: 12, color: C.muted, minWidth: 38, textAlign: "center", fontVariantNumeric: "tabular-nums" },
  gridFocus: { outline: "none", border: `1px solid ${C.line}`, borderTop: `4px solid ${C.blue}`, borderRadius: "4px 4px 12px 12px", background: C.surface, overflow: "hidden", minWidth: 0 },
  scroll: { overflow: "auto", maxHeight: "62vh", minHeight: 260, WebkitOverflowScrolling: "touch", overscrollBehavior: "contain" },
  table: { borderCollapse: "separate", borderSpacing: 0, tableLayout: "fixed", userSelect: "none" },
  corner: { position: "sticky", top: 0, left: 0, zIndex: 5, background: C.paper, borderRight: `1px solid ${C.line}`, borderBottom: `1px solid ${C.line}`, width: NUM_W, height: HEAD_H },
  colHead: { position: "sticky", top: 0, zIndex: 4, background: C.paper, color: C.muted, fontSize: 12, fontWeight: 700, borderRight: `1px solid ${C.line}`, borderBottom: `1px solid ${C.line}`, height: HEAD_H, cursor: "pointer" },
  rowHead: { position: "sticky", left: 0, zIndex: 1, background: C.paper, color: C.muted, fontSize: 11.5, fontWeight: 700, borderRight: `1px solid ${C.line}`, borderBottom: `1px solid ${C.line}`, fontVariantNumeric: "tabular-nums", width: NUM_W },
  headOn: { background: "#DCE9F3", color: C.blueText },
  cell: { borderRight: `1px solid #EEEBE3`, borderBottom: `1px solid #EEEBE3`, padding: "0 7px", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", fontVariantNumeric: "tabular-nums", cursor: "cell" },
  cellInput: { width: "100%", boxSizing: "border-box", border: "none", outline: `2px solid ${C.blue}`, outlineOffset: -2, padding: "0 7px", fontFamily: SANS, background: "#FFFFFF", color: C.ink },
  resize: { position: "absolute", right: -3, top: 0, width: 7, height: "100%", cursor: "col-resize", zIndex: 6 },
  moreRow: { display: "flex", flexWrap: "wrap", gap: 12, alignItems: "center", padding: "10px 12px", position: "sticky", left: 0 },
  tabsRow: { display: "flex", flexWrap: "wrap", alignItems: "center", gap: 4 },
  sheetTab: { border: `1px solid ${C.line}`, borderTop: "none", background: C.surface, color: C.ink, fontWeight: 700, fontSize: 13, padding: "8px 14px", borderRadius: "0 0 10px 10px", cursor: "pointer", fontFamily: SANS, display: "inline-flex", alignItems: "center", gap: 4 },
  sheetTabOn: { background: C.blueText, color: "#FFFFFF", borderColor: C.blueText },
  sheetAdd: { width: 36, height: 34, border: `1px dashed ${C.green}`, background: "transparent", borderRadius: "0 0 10px 10px", cursor: "pointer", display: "inline-flex", alignItems: "center", justifyContent: "center" },
  linkBtn: { border: "none", background: "transparent", color: C.green, fontWeight: 700, fontSize: 13, cursor: "pointer", padding: "8px 6px", fontFamily: SANS },
  inline: { display: "flex", flexWrap: "wrap", alignItems: "center", gap: 10, padding: 12, border: `1px solid ${C.line}`, borderRadius: 12, background: C.surface },
  textInput: { flex: 1, minWidth: 160, border: `1px solid ${C.line}`, borderRadius: 10, padding: "9px 11px", fontSize: 14, fontFamily: SANS, color: C.ink, background: "#FFFFFF" },
  primary: { border: "none", background: C.green, color: "#FFFFFF", fontWeight: 800, fontSize: 14, padding: "10px 16px", borderRadius: 11, cursor: "pointer", fontFamily: SANS },
  financeRow: { display: "flex", gap: 10, alignItems: "flex-start", fontSize: 13, color: C.muted, lineHeight: 1.5, cursor: "pointer" },
  muted: { fontSize: 13, color: C.muted, margin: 0, lineHeight: 1.5 },
  empty: { display: "flex", flexDirection: "column", gap: 18, fontFamily: SANS },
  h2: { fontFamily: SERIF, fontSize: 24, margin: 0, color: C.ink },
  templateGrid: { display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(230px, 1fr))", gap: 10 },
  templateCard: { display: "flex", alignItems: "center", gap: 12, padding: 14, borderRadius: 14, border: `1px solid ${C.line}`, borderLeft: `4px solid ${C.blue}`, background: C.surface, cursor: "pointer", fontFamily: SANS },
  templateIcon: { width: 42, height: 42, borderRadius: 12, background: C.blueSoft, display: "inline-flex", alignItems: "center", justifyContent: "center", flex: "none" },
};
