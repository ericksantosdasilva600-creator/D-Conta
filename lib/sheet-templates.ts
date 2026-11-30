import { cellKey, makeTab, type Cell, type CellBg, type CellFormat, type SheetTab } from "./sheet-engine";
import type { Transaction } from "./app-data";

type Row = (string | { v: string; fmt?: CellFormat; b?: boolean; bg?: CellBg })[];

function build(name: string, rows: Row[], widths: Record<string, number> = {}, opts: { headerBg?: CellBg } = {}): SheetTab {
  const cells: Record<string, Cell> = {};
  rows.forEach((row, r) => row.forEach((item, c) => {
    if (item === "") return;
    const cell: Cell = typeof item === "string" ? { v: item } : { ...item };
    if (r === 0) { cell.b = true; cell.bg = opts.headerBg ?? "green"; }
    cells[cellKey(c, r)] = cell;
  }));
  return makeTab(name, cells, { widths, rows: Math.max(50, rows.length + 20), cols: Math.max(8, (rows[0]?.length ?? 0) + 2) });
}
const brl = (v: string) => ({ v, fmt: "brl" as const });
const total = (v: string, fmt: CellFormat = "brl") => ({ v, fmt, b: true, bg: "paper" as const });

export type TemplateId = "orcamento" | "gastos" | "dividas" | "metas" | "mercado" | "habitos";
export const TEMPLATES: { id: TemplateId; name: string; detail: string; icon: string; make: () => SheetTab }[] = [
  {
    id: "orcamento", name: "Orçamento do mês", detail: "Quanto entra, quanto sai e quanto sobra", icon: "calculator-variant-outline",
    make: () => build("Orçamento", [
      ["Categoria", "Planejado", "Gasto", "Diferença"],
      ["Salário", brl("3200"), brl("3200"), { v: "=B2-C2", fmt: "brl" }],
      ["Moradia", brl("900"), brl("900"), { v: "=B3-C3", fmt: "brl" }],
      ["Mercado", brl("700"), brl("0"), { v: "=B4-C4", fmt: "brl" }],
      ["Transporte", brl("250"), brl("0"), { v: "=B5-C5", fmt: "brl" }],
      ["Contas da casa", brl("300"), brl("0"), { v: "=B6-C6", fmt: "brl" }],
      ["Lazer", brl("200"), brl("0"), { v: "=B7-C7", fmt: "brl" }],
      ["Total de gastos", total("=SOMA(B3:B7)"), total("=SOMA(C3:C7)"), total("=B8-C8")],
      ["Sobra do mês", total("=B2-B8"), total("=C2-C8"), ""],
    ], { A: 150, B: 120, C: 120, D: 120 }),
  },
  {
    id: "gastos", name: "Controle de gastos", detail: "Cada gasto numa linha, com total por categoria", icon: "receipt-text-outline",
    make: () => build("Gastos", [
      ["Data", "Descrição", "Categoria", "Valor", "", "Categoria", "Total"],
      [{ v: "01/12/2026", fmt: "date" }, "Mercado", "Mercado", brl("186,40"), "", "Mercado", { v: "=SOMASE(C2:C200;F2;D2:D200)", fmt: "brl" }],
      [{ v: "02/12/2026", fmt: "date" }, "Ônibus", "Transporte", brl("4,90"), "", "Transporte", { v: "=SOMASE(C2:C200;F3;D2:D200)", fmt: "brl" }],
      ["", "", "", "", "", "Delivery", { v: "=SOMASE(C2:C200;F4;D2:D200)", fmt: "brl" }],
      ["", "", "", "", "", "Total", total("=SOMA(D2:D200)")],
    ], { A: 100, B: 170, C: 120, D: 110, E: 30, F: 110, G: 110 }),
  },
  {
    id: "dividas", name: "Dívidas", detail: "Quanto falta, parcela e juros de cada uma", icon: "credit-card-clock-outline",
    make: () => build("Dívidas", [
      ["Dívida", "Total", "Já paguei", "Falta", "Parcela", "Juros ao mês", "Meses para quitar"],
      ["Cartão", brl("1200"), brl("300"), { v: "=B2-C2", fmt: "brl" }, brl("200"), { v: "12%", fmt: "pct" }, "=SE(E2>0;ARRED(D2/E2;0);\"-\")"],
      ["Empréstimo", brl("2500"), brl("500"), { v: "=B3-C3", fmt: "brl" }, brl("250"), { v: "3%", fmt: "pct" }, "=SE(E3>0;ARRED(D3/E3;0);\"-\")"],
      ["Total", total("=SOMA(B2:B3)"), total("=SOMA(C2:C3)"), total("=SOMA(D2:D3)"), total("=SOMA(E2:E3)"), "", ""],
    ], { A: 130, B: 110, C: 110, D: 110, E: 100, F: 110, G: 150 }, { headerBg: "coral" }),
  },
  {
    id: "metas", name: "Metas de economia", detail: "Quanto já guardou e quanto falta por mês", icon: "piggy-bank-outline",
    make: () => build("Metas", [
      ["Meta", "Valor da meta", "Já guardei", "Falta", "Meses até o prazo", "Guardar por mês", "Progresso"],
      ["Reserva de emergência", brl("6000"), brl("1450"), { v: "=B2-C2", fmt: "brl" }, "8", { v: "=SE(E2>0;D2/E2;0)", fmt: "brl" }, { v: "=SE(B2>0;C2/B2;0)", fmt: "pct" }],
      ["Viagem", brl("2000"), brl("0"), { v: "=B3-C3", fmt: "brl" }, "10", { v: "=SE(E3>0;D3/E3;0)", fmt: "brl" }, { v: "=SE(B3>0;C3/B3;0)", fmt: "pct" }],
    ], { A: 180, B: 120, C: 110, D: 110, E: 130, F: 130, G: 100 }, { headerBg: "blue" }),
  },
  {
    id: "mercado", name: "Lista do mercado", detail: "Quantidade × preço, com o total da compra", icon: "cart-outline",
    make: () => build("Mercado", [
      ["Item", "Qtd.", "Preço", "Subtotal", "Comprado?", "", "Resumo", ""],
      ["Arroz 5 kg", "1", brl("25,90"), { v: "=B2*C2", fmt: "brl" }, "não", "", "Total da compra", total("=SOMA(D2:D200)")],
      ["Feijão 1 kg", "2", brl("8,50"), { v: "=B3*C3", fmt: "brl" }, "não", "", "Comprados", { v: "=CONT.SE(E2:E200;\"sim\")&\" de \"&CONT.VALORES(A2:A200)" }],
      ["Café 500 g", "1", brl("19,90"), { v: "=B4*C4", fmt: "brl" }, "sim"],
    ], { A: 160, B: 60, C: 100, D: 110, E: 100, F: 30, G: 130, H: 110 }, { headerBg: "amber" }),
  },
  {
    id: "habitos", name: "Hábitos da semana", detail: "Marque 1 no dia que fez", icon: "calendar-check-outline",
    make: () => build("Hábitos", [
      ["Hábito", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom", "Feitos"],
      ["Beber 2 L de água", "1", "1", "", "1", "", "", "", "=SOMA(B2:H2)&\" de 7\""],
      ["Ler 10 páginas", "1", "", "1", "", "", "", "", "=SOMA(B3:H3)&\" de 7\""],
      ["Caminhar", "", "", "", "", "", "", "", "=SOMA(B4:H4)&\" de 7\""],
    ], { A: 170, B: 48, C: 48, D: 48, E: 48, F: 48, G: 48, H: 48, I: 90 }),
  },
];

/** Aba só de leitura com os lançamentos de Finanças (só aparece quando a pessoa liga a opção). */
export const FINANCE_TAB_ID = "financas-lancamentos";
export function financeTab(transactions: Transaction[]): SheetTab {
  const rows: Row[] = [["Data", "O que foi", "Estabelecimento", "Categoria", "Tipo", "Valor"]];
  const sorted = [...transactions].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 1500);
  for (const t of sorted) {
    const [y, m, d] = t.date.split("-");
    rows.push([{ v: y && m && d ? `${d}/${m}/${y}` : t.date, fmt: "date" }, { v: t.merchant, fmt: "text" }, { v: t.place ?? "", fmt: "text" }, { v: t.category, fmt: "text" }, t.kind === "income" ? "Entrada" : "Saída", { v: String(t.kind === "income" ? t.amount : -t.amount).replace(".", ","), fmt: "brl" }]);
  }
  const tab = build("Lançamentos", rows, { A: 100, B: 170, C: 170, D: 130, E: 80, F: 110 }, { headerBg: "blue" });
  return { ...tab, id: FINANCE_TAB_ID };
}
