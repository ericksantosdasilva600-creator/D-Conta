import { describe, expect, it } from "vitest";
import { normalizeSimItems, perMonthFromTotal, projectSimulation, recentAverage, simAmountForMonth, simItemToTransactions, type SimItem } from "../lib/simulation";
import type { RecurringBill, Transaction } from "../lib/app-data";

const tx = (id: string, kind: "income" | "expense", amount: number, date: string, extra: Partial<Transaction> = {}): Transaction => ({
  id, kind, amount, merchant: id, category: "Outros", date, dueDate: "", paid: true, priority: "medium", notes: "", receiptUri: "", scope: "personal", account: "main", ...extra,
});
const bill = (id: string, amount: number, paidMonths: string[] = [], active = true): RecurringBill => ({ id, name: id, amount, category: "Moradia", dueDay: 10, account: "main", paidMonths, active });
const item = (extra: Partial<SimItem> = {}): SimItem => ({ id: "s1", kind: "expense", label: "Celular", amount: 200, startMonth: "2026-12", months: 3, active: true, ...extra });

const transactions: Transaction[] = [
  tx("ago-r", "income", 2800, "2026-08-05"), tx("ago-g", "expense", 800, "2026-08-10"),
  tx("set-r", "income", 3000, "2026-09-05"), tx("set-g", "expense", 1200, "2026-09-10"),
  tx("out-r", "income", 3000, "2026-10-05"), tx("out-g", "expense", 1000, "2026-10-10"),
  tx("nov-r", "income", 3200, "2026-11-05"), tx("nov-aluguel", "expense", 900, "2026-11-10", { dueDate: "2026-11-10", recurringBillId: "b1" }),
  tx("viagem", "expense", 5000, "2026-11-12", { scope: "trip" }),
];
const bills = [bill("b1", 900, ["2026-11"]), bill("b2", 100), bill("b3", 50, [], false)];
const base = { transactions, recurringBills: bills, items: [] as SimItem[], fromMonth: "2026-11", count: 4, currentMonth: "2026-11" };

describe("cenário salvo", () => {
  it("descarta o que estiver quebrado e limpa o resto", () => {
    const out = normalizeSimItems([
      { id: "a", kind: "income", label: "  Aumento  ", amount: 150.456, startMonth: "2026-12", months: 999, active: false },
      { id: "a", kind: "expense", label: "duplicado", amount: 1, startMonth: "2026-12", months: 1 },
      { id: "b", amount: -5, startMonth: "2026-12", months: 1 },
      { id: "c", amount: 10, startMonth: "2026-13", months: 1 },
      { id: "d", amount: "abc", startMonth: "2026-12", months: 1 },
      "lixo", null,
    ]);
    expect(out).toEqual([{ id: "a", kind: "income", label: "Aumento", amount: 150.46, startMonth: "2026-12", months: 120, active: false }]);
  });
  it("dado antigo, sem cenário, vira lista vazia", () => {
    expect(normalizeSimItems(undefined)).toEqual([]);
    expect(normalizeSimItems("x")).toEqual([]);
  });
  it("nome vazio vira Sem nome e meses mínimos é 1", () => {
    expect(normalizeSimItems([{ id: "a", label: "  ", amount: 10, startMonth: "2026-12", months: 0 }])[0]).toMatchObject({ label: "Sem nome", months: 1, active: true, kind: "expense" });
  });
});

describe("valor do item em cada mês", () => {
  it("vale só dentro do período", () => {
    const it3 = item();
    expect(["2026-11", "2026-12", "2027-01", "2027-02", "2027-03"].map((m) => simAmountForMonth(it3, m))).toEqual([0, 200, 200, 200, 0]);
  });
  it("desligado não conta", () => { expect(simAmountForMonth(item({ active: false }), "2026-12")).toBe(0); });
  it("passa de um ano para o outro", () => { expect(simAmountForMonth(item({ startMonth: "2026-11", months: 3 }), "2027-01")).toBe(200); });
  it("divide um total em meses", () => {
    expect(perMonthFromTotal(1200, 5)).toBe(240);
    expect(perMonthFromTotal(100, 3)).toBe(33.33);
    expect(perMonthFromTotal(100, 0)).toBe(100);
  });
});

describe("média dos últimos meses", () => {
  it("usa até 3 meses fechados com movimentos e ignora viagem", () => {
    expect(recentAverage(transactions, "2026-11")).toEqual({ income: 2933.33, expense: 1000, months: 3 });
  });
  it("sem histórico, média zero", () => { expect(recentAverage([], "2026-11")).toEqual({ income: 0, expense: 0, months: 0 }); });
});

describe("projeção", () => {
  it("só o registrado: mês atual soma o que foi lançado e as contas fixas que faltam", () => {
    const [nov, dez] = projectSimulation({ ...base, mode: "registered" });
    // aluguel já pago e lançado; internet ainda não; conta desligada não conta; viagem fica de fora
    expect(nov).toMatchObject({ baseIncome: 3200, baseExpense: 1000, baseBalance: 2200, estimated: false });
    // no mês seguinte nada foi lançado: sobram só as contas fixas ativas
    expect(dez).toMatchObject({ baseIncome: 0, baseExpense: 1000, baseBalance: -1000, estimated: false });
  });
  it("com média: mês futuro vazio usa a média dos últimos meses", () => {
    const [nov, dez] = projectSimulation({ ...base, mode: "average" });
    expect(nov.estimated).toBe(false);
    expect(nov.baseBalance).toBe(2200);
    expect(dez).toMatchObject({ baseIncome: 2933.33, baseExpense: 1000, baseBalance: 1933.33, estimated: true });
  });
  it("com média, o registrado (com as contas fixas) maior que a média vale mais que a média", () => {
    const more = [...transactions, tx("dez-r", "income", 4000, "2026-12-05"), tx("dez-g", "expense", 1500, "2026-12-08")];
    const [, dez] = projectSimulation({ ...base, transactions: more, mode: "average" });
    // 1.500 lançados + 1.000 de contas fixas que ainda não foram pagas
    expect(dez).toMatchObject({ baseIncome: 4000, baseExpense: 2500, estimated: true });
  });
  it("a simulação muda só o período dela, e o cenário fica separado do real", () => {
    const rows = projectSimulation({ ...base, items: [item({ months: 2 })], mode: "average", count: 5 });
    expect(rows.map((r) => r.diff)).toEqual([0, -200, -200, 0, 0]);
    expect(rows[1]).toMatchObject({ baseBalance: 1933.33, balance: 1733.33, simExpense: 200, expense: 1200 });
  });
  it("entrada soma e gasto tira, juntos", () => {
    const rows = projectSimulation({ ...base, items: [item({ id: "a", kind: "income", amount: 500, months: 1 }), item({ id: "b", amount: 150, months: 1 })], mode: "registered" });
    expect(rows[1]).toMatchObject({ simIncome: 500, simExpense: 150, diff: 350, balance: -650 });
  });
  it("não mexe nos movimentos de entrada", () => {
    const copy = JSON.stringify(transactions);
    projectSimulation({ ...base, items: [item()], mode: "average" });
    expect(JSON.stringify(transactions)).toBe(copy);
  });
  it("sem histórico, a média não inventa números", () => {
    const [nov, dez] = projectSimulation({ ...base, transactions: [], recurringBills: [], mode: "average" });
    expect(nov.baseBalance).toBe(0);
    expect(dez).toMatchObject({ baseIncome: 0, baseExpense: 0, estimated: false });
  });
});

describe("lançar o cenário de verdade", () => {
  const now = new Date("2026-11-30T12:00:00");
  it("cria um movimento por mês, pendente se for despesa", () => {
    const list = simItemToTransactions(item({ months: 3 }), now);
    expect(list).toHaveLength(3);
    expect(list.map((t) => t.date)).toEqual(["2026-12-30", "2027-01-30", "2027-02-28"]);
    expect(list.every((t) => t.kind === "expense" && !t.paid && t.amount === 200 && t.merchant === "Celular" && t.scope === "personal")).toBe(true);
    expect(list[0].dueDate).toBe("2026-12-30");
    expect(new Set(list.map((t) => t.id)).size).toBe(3);
  });
  it("entrada nasce recebida e sem vencimento", () => {
    const [t] = simItemToTransactions(item({ kind: "income", months: 1 }), now);
    expect(t).toMatchObject({ kind: "income", paid: true, dueDate: "", category: "Outras receitas" });
  });
});
