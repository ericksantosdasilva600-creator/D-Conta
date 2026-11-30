import { afterEach, describe, expect, it, vi } from "vitest";
import { addDemoData, demoBill, hasDemoData, removeDemoData } from "../lib/demo-data";
import { dayInMonth, monthKey } from "../lib/finance-extra";
import { daysBetweenKeys, localDateKey } from "../lib/format";
import type { AppData } from "../lib/app-data";

const empty = { transactions: [], recurringBills: [], goals: [], debts: [], habits: [], completedByDate: {}, tasks: [], notes: [], studySubjects: [], studyItems: [], healthLogs: [] } as unknown as AppData;

// Dias difíceis: começo e fim de mês, fevereiro (inclusive bissexto) e virada de ano.
const DAYS = ["2026-11-01", "2026-11-02", "2026-11-15", "2026-11-28", "2026-11-30", "2026-12-31", "2027-01-31", "2027-02-28", "2028-02-29"];

afterEach(() => { vi.useRealTimers(); });

describe.each(DAYS)("exemplo aberto em %s", (date) => {
  const open = () => { vi.useFakeTimers(); vi.setSystemTime(new Date(`${date}T12:00:00`)); return addDemoData(empty); };

  it("nenhuma conta fixa de exemplo abre vencida", () => {
    const demo = open();
    const today = localDateKey(), month = monthKey();
    expect(demo.recurringBills.length).toBeGreaterThan(0);
    for (const bill of demo.recurringBills) expect(bill.paidMonths.includes(month) || dayInMonth(month, bill.dueDay) >= today).toBe(true);
  });
  it("no máximo uma conta perto de vencer (5 dias)", () => {
    const demo = open();
    const today = localDateKey(), month = monthKey();
    const near = demo.recurringBills.filter((b) => !b.paidMonths.includes(month) && daysBetweenKeys(today, dayInMonth(month, b.dueDay)) <= 5);
    expect(near.length).toBeLessThanOrEqual(1);
  });
  it("o resumo do mês abre com saldo positivo", () => {
    const demo = open();
    const month = monthKey();
    const inMonth = demo.transactions.filter((t) => t.date.startsWith(month));
    const income = inMonth.filter((t) => t.kind === "income").reduce((s, t) => s + t.amount, 0);
    const expense = inMonth.filter((t) => t.kind === "expense").reduce((s, t) => s + t.amount, 0);
    expect(inMonth.length).toBeGreaterThan(0);
    expect(income - expense).toBeGreaterThan(0);
  });
  it("nenhuma tarefa de exemplo abre atrasada", () => {
    const demo = open();
    const today = localDateKey();
    expect(demo.tasks.filter((t) => t.dueDate && t.dueDate < today && t.status !== "done")).toEqual([]);
  });
  it("nenhum movimento de exemplo fica no futuro", () => {
    const demo = open();
    const today = localDateKey();
    expect(demo.transactions.filter((t) => t.date > today)).toEqual([]);
  });
});

describe("conta fixa de exemplo", () => {
  it("vence em N dias e, se cair no mês seguinte, o mês atual já está pago", () => {
    const a = demoBill("x", "Aluguel", 900, "Moradia", 3, new Date("2026-11-15T12:00:00"));
    expect(a).toMatchObject({ id: "demo-x", dueDay: 18, paidMonths: [], active: true });
    const b = demoBill("x", "Aluguel", 900, "Moradia", 3, new Date("2026-11-30T12:00:00"));
    expect(b).toMatchObject({ dueDay: 3, paidMonths: ["2026-11"] });
    const c = demoBill("x", "Aluguel", 900, "Moradia", 3, new Date("2026-12-30T12:00:00"));
    expect(c).toMatchObject({ dueDay: 2, paidMonths: ["2026-12"] });
  });
});

describe("remover exemplos", () => {
  it("tira tudo o que veio do exemplo e deixa o resto", () => {
    vi.useFakeTimers(); vi.setSystemTime(new Date("2026-11-30T12:00:00"));
    const mine = { ...empty, notes: [{ id: "minha-nota", title: "x", body: "y", tags: [], project: "", relatedTaskId: "", createdAt: "", updatedAt: "" }] } as unknown as AppData;
    const demo = addDemoData(mine);
    expect(hasDemoData(demo)).toBe(true);
    const back = removeDemoData(demo);
    expect(hasDemoData(back)).toBe(false);
    expect(back.notes.map((n) => n.id)).toEqual(["minha-nota"]);
    expect(back.recurringBills).toEqual([]);
    expect(back.transactions).toEqual([]);
  });
});
