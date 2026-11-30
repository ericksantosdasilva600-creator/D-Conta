import { describe, expect, it } from "vitest";
import { colIndex, colName, computeWorkbook, displayValue, inferFormat, isError, makeTab, parseCSV, parseDateBR, parseNumberBR, parseTSV, rowsToCells, toCSV, toTSV, type Cell } from "../lib/sheet-engine";

import { formulaFromExcel, formulaToExcel, readXlsx, writeXlsx } from "../lib/sheet-xlsx";

import { TEMPLATES } from "../lib/sheet-templates";

import { normalizeSheets } from "../lib/sheet-store";

const book = (cells: Record<string, string>, more: { name: string; cells: Record<string, string> }[] = []) => {
  const toCells = (c: Record<string, string>) => Object.fromEntries(Object.entries(c).map(([k, v]) => [k, { v } as Cell]));
  const tabs = [makeTab("Janeiro", toCells(cells)), ...more.map((m) => makeTab(m.name, toCells(m.cells)))];
  const wb = computeWorkbook(tabs);
  return (key: string, tab = 0) => wb.valueOf(tabs[tab], key);
};

describe("endereços", () => {
  it("converte colunas", () => {
    expect(colName(0)).toBe("A");
    expect(colName(25)).toBe("Z");
    expect(colName(26)).toBe("AA");
    expect(colIndex("AB")).toBe(27);
  });
});

describe("números no jeito brasileiro", () => {
  it.each([
    ["1.234,56", 1234.56], ["R$ 2.450,00", 2450], ["-R$ 10,5", -10.5], ["10%", 0.1], ["12,5%", 0.125],
    ["1234.56", 1234.56], ["1.234", 1234], ["0.5", 0.5], ["1,5", 1.5], ["(30)", -30], ["1,234.5", 1234.5],
  ])("%s → %s", (input, expected) => { expect(parseNumberBR(input)).toBeCloseTo(expected as number); });
  it("recusa texto", () => { expect(parseNumberBR("mercado")).toBeNull(); expect(parseNumberBR("1.2.3,4,5")).toBeNull(); });
  it("lê datas válidas e recusa impossíveis", () => {
    expect(parseDateBR("01/01/2026")).toBe(46023);
    expect(parseDateBR("31/02/2026")).toBeNull();
  });
  it("infere formato", () => {
    expect(inferFormat("R$ 10")).toBe("brl");
    expect(inferFormat("5%")).toBe("pct");
    expect(inferFormat("05/11/2026")).toBe("date");
    expect(inferFormat("42")).toBe("auto");
  });
});

describe("fórmulas", () => {
  const v = book({ A1: "100", A2: "R$ 50,50", A3: "mercado", A4: "=A1+A2", A5: "=SOMA(A1:A2)", A6: "=SUM(A1:A3)", A7: "=MÉDIA(A1;A2)", A8: "=MEDIA(A1:A2)",
    B1: "=SE(A1>50;\"alto\";\"baixo\")", B2: "=IF(A1<50,\"alto\",\"baixo\")", B3: "=CONT.SE(C1:C5;\">10\")", B4: "=SOMASE(C1:C5;\">10\")", B5: "=COUNTIF(D1:D4;\"mercado\")",
    B6: "=SOMASE(D1:D4;\"mercado\";C1:C4)", B7: "=MÍNIMO(C1:C5)", B8: "=MAX(C1:C5)", B9: "=A1/0", B10: "=B11", B11: "=B10", B12: "=FOO(1)", B13: "=2^3*2", B14: "=10%*A1",
    B15: "=\"R$ \"&A1", B16: "=ARRED(2,345;2)", B17: "=-A1+5", B18: "=Fevereiro!A1*2", B19: "=SOMA('Fevereiro'!A1:A2)", B20: "=(1+2)*3", B21: "=A1>=100",
    C1: "5", C2: "20", C3: "30", C4: "8", C5: "",
    D1: "Mercado", D2: "Uber", D3: "mercado", D4: "Farmácia",
  }, [{ name: "Fevereiro", cells: { A1: "7", A2: "3" } }]);
  it("soma e operações", () => {
    expect(v("A4")).toBeCloseTo(150.5);
    expect(v("A5")).toBeCloseTo(150.5);
    expect(v("A6")).toBeCloseTo(150.5); // texto no intervalo é ignorado, como no Excel
    expect(v("A7")).toBeCloseTo(75.25);
    expect(v("A8")).toBeCloseTo(75.25);
    expect(v("B13")).toBe(16);
    expect(v("B14")).toBe(10);
    expect(v("B17")).toBe(-95);
    expect(v("B20")).toBe(9);
    expect(v("B21")).toBe(true);
  });
  it("SE / IF em português e inglês", () => { expect(v("B1")).toBe("alto"); expect(v("B2")).toBe("baixo"); });
  it("CONT.SE e SOMASE", () => {
    expect(v("B3")).toBe(2);
    expect(v("B4")).toBe(50);
    expect(v("B5")).toBe(2); // sem diferenciar maiúsculas
    expect(v("B6")).toBe(35);
  });
  it("mínimo e máximo", () => { expect(v("B7")).toBe(5); expect(v("B8")).toBe(30); });
  it("texto com &", () => { expect(v("B15")).toBe("R$ 100"); });
  it("ARRED com vírgula decimal", () => { expect(v("B16")).toBe(2.35); });
  it("referência a outra aba", () => { expect(v("B18")).toBe(14); expect(v("B19")).toBe(10); });
  it("erros claros", () => {
    const b9 = v("B9"), b10 = v("B10"), b12 = v("B12");
    expect(isError(b9) && b9.code).toBe("#DIV/0!");
    expect(isError(b10) && b10.code).toBe("#CICLO!");
    expect(isError(b12) && b12.code).toBe("#NOME?");
  });
});

describe("exibição", () => {
  it("formata R$, porcentagem e data", () => {
    expect(displayValue(2450, { v: "2450", fmt: "brl" })).toBe("R$ 2.450,00");
    expect(displayValue(0.125, { v: "0,125", fmt: "pct" })).toBe("12,5%");
    expect(displayValue(46023, { v: "01/01/2026" })).toBe("01/01/2026");
    expect(displayValue(1234.5, { v: "1234,5" })).toBe("1.234,5");
  });
});

describe("copiar e colar", () => {
  it("lê o que vem do Excel (Tab e quebra de linha, com aspas)", () => {
    expect(parseTSV("Item\tValor\r\nArroz\t25,90\r\n\"Feijão\ncarioca\"\t8\r\n")).toEqual([["Item", "Valor"], ["Arroz", "25,90"], ["Feijão\ncarioca", "8"]]);
    expect(parseTSV(toTSV([["a\tb", "c"]]))).toEqual([["a\tb", "c"]]);
  });
  it("CSV com ; ou ,", () => {
    expect(parseCSV("a;b\n1;\"2;3\"")).toEqual([["a", "b"], ["1", "2;3"]]);
    expect(parseCSV("a,b\n1,2")).toEqual([["a", "b"], ["1", "2"]]);
    expect(parseCSV(toCSV([["x;y", "z"]]))).toEqual([["x;y", "z"]]);
  });
  it("cola a partir da célula escolhida", () => {
    expect(rowsToCells([["1", "2"], ["", "4"]], 1, 2)).toEqual({ B3: { v: "1" }, C3: { v: "2" }, C4: { v: "4" } });
  });
});

describe("arquivo .xlsx", () => {
  it("traduz fórmulas para o Excel e de volta", () => {
    expect(formulaToExcel('SOMA(A1:A3;2,5)+SE(B1>0;"ok; sim";"não")')).toBe('SUM(A1:A3,2.5)+IF(B1>0,"ok; sim","não")');
    expect(formulaFromExcel('IF(A1>5,1.5,"a,b")')).toBe('IF(A1>5;1.5;"a,b")');
  });
  it("grava e lê de novo sem perder dados", () => {
    const tab = makeTab("Orçamento", { A1: { v: "Item", b: true }, B1: { v: "Valor" }, A2: { v: "Aluguel" }, B2: { v: "R$ 900,00" }, A3: { v: "Total" }, B3: { v: "=SOMA(B2:B2)" }, C2: { v: "15%" }, D2: { v: "<&> \"x\"" } });
    const wb = computeWorkbook([tab]);
    const bytes = writeXlsx([tab], (t, k) => wb.valueOf(t, k));
    const [back] = readXlsx(bytes);
    expect(back.name).toBe("Orçamento");
    expect(back.cells.A1.v).toBe("Item");
    expect(back.cells.B2).toEqual({ v: "900", fmt: "brl" });
    expect(back.cells.A1.b).toBe(true);
    expect(back.cells.B3.v).toBe("=SUM(B2:B2)");
    expect(back.cells.C2).toEqual({ v: "0,15", fmt: "pct" });
    expect(back.cells.D2.v).toBe('<&> "x"');
    expect(computeWorkbook([back]).valueOf(back, "B3")).toBe(900);
  });
});

describe("modelos prontos", () => {
  it("nenhuma fórmula dos modelos dá erro", () => {
    for (const t of TEMPLATES) {
      const tab = t.make();
      const wb = computeWorkbook([tab]);
      for (const key of Object.keys(tab.cells)) {
        const v = wb.valueOf(tab, key);
        expect(isError(v) ? `${t.id} ${key} ${v.code}` : "ok").toBe("ok");
      }
    }
  });
  it("orçamento soma certo", () => {
    const tab = TEMPLATES[0].make();
    expect(computeWorkbook([tab]).valueOf(tab, "B8")).toBe(2350);
    expect(computeWorkbook([tab]).valueOf(tab, "B9")).toBe(850);
  });
});

describe("dados salvos da planilha", () => {
  it("dados antigos sem planilha viram planilha vazia", () => {
    expect(normalizeSheets(undefined)).toEqual({ tabs: [], activeTabId: "", financeLink: false });
  });
  it("descarta o que estiver quebrado e mantém o resto", () => {
    const out = normalizeSheets({ tabs: [
      { id: "a", name: "Jan", cells: { A1: { v: "1", fmt: "brl", bg: "roxo" }, ZZZ9: { v: "x" }, B2: { v: 5 }, c3: { v: "ok", b: true } }, rows: 99999, cols: 2, widths: { A: 9999, "1": 5 }, freeze: false },
      { id: "a", name: "duplicada", cells: {} },
      "lixo",
    ], activeTabId: "nao-existe", financeLink: "sim" });
    expect(out.tabs).toHaveLength(1);
    expect(out.tabs[0].cells).toEqual({ A1: { v: "1", fmt: "brl" }, C3: { v: "ok", b: true } });
    expect(out.tabs[0].rows).toBe(2000);
    expect(out.tabs[0].cols).toBe(3);
    expect(out.tabs[0].widths).toEqual({ A: 480 });
    expect(out.tabs[0].freeze).toBe(false);
    expect(out.activeTabId).toBe("a");
    expect(out.financeLink).toBe(false);
  });
});
