/**
 * Simulação financeira ("e se…"): contas puras, sem tela. O cenário é uma lista de itens que somam ou
 * tiram dinheiro dos meses seguintes, sem tocar nos movimentos reais.
 */
import type { RecurringBill, Transaction } from "./app-data";
import { addMonths, dayInMonth, monthDiff } from "./finance-extra";
import { createId } from "./format";

export type SimKind = "expense" | "income";
export type SimItem = {
  id: string;
  kind: SimKind;
  label: string;
  /** Valor de cada mês. */
  amount: number;
  /** Primeiro mês (AAAA-MM). */
  startMonth: string;
  /** Por quantos meses se repete (1 = só neste mês). */
  months: number;
  /** Desligado = sai do cenário, mas continua guardado para comparar. */
  active: boolean;
};

export const MAX_SIM_ITEMS = 40;
export const MAX_SIM_MONTHS = 120;
const round2 = (n: number) => Math.round((n + Number.EPSILON * Math.sign(n)) * 100) / 100;
const isMonthKey = (v: unknown): v is string => typeof v === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(v);

/** Lê o cenário salvo sem confiar no formato: o que estiver errado é descartado em vez de travar o app. */
export function normalizeSimItems(value: unknown): SimItem[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const out: SimItem[] = [];
  for (const raw of value.slice(0, MAX_SIM_ITEMS)) {
    if (!raw || typeof raw !== "object") continue;
    const r = raw as Record<string, unknown>;
    const amount = Number(r.amount);
    const months = Math.round(Number(r.months));
    if (typeof r.id !== "string" || !r.id || seen.has(r.id) || !isMonthKey(r.startMonth)) continue;
    if (!Number.isFinite(amount) || amount < 0 || amount > 1e9 || !Number.isFinite(months)) continue;
    seen.add(r.id);
    out.push({
      id: r.id,
      kind: r.kind === "income" ? "income" : "expense",
      label: (typeof r.label === "string" ? r.label.trim().slice(0, 60) : "") || "Sem nome",
      amount: round2(amount),
      startMonth: r.startMonth,
      months: Math.min(MAX_SIM_MONTHS, Math.max(1, months)),
      active: r.active !== false,
    });
  }
  return out;
}

/** Quanto o item soma (ou tira) num mês: o valor mensal dentro do período, zero fora dele ou se estiver desligado. */
export function simAmountForMonth(item: SimItem, month: string): number {
  if (!item.active) return 0;
  const offset = monthDiff(item.startMonth, month);
  return offset >= 0 && offset < item.months ? item.amount : 0;
}

/** Valor total dividido em meses: R$ 1.200 em 5 vezes dá R$ 240 por mês. */
export function perMonthFromTotal(total: number, months: number) {
  return months > 0 ? round2(total / months) : round2(total);
}

export type BaseMode = "average" | "registered";
export type SimRow = {
  month: string;
  /** O mês depende de estimativa (média dos últimos meses), não só do que está registrado. */
  estimated: boolean;
  baseIncome: number;
  baseExpense: number;
  baseBalance: number;
  simIncome: number;
  simExpense: number;
  income: number;
  expense: number;
  balance: number;
  /** O que a simulação muda na sobra do mês. */
  diff: number;
};

type Totals = { income: number; expense: number; count: number };

function monthTotals(transactions: Transaction[], month: string): Totals {
  const t: Totals = { income: 0, expense: 0, count: 0 };
  for (const x of transactions) {
    if (x.scope !== "personal" || !x.date.startsWith(month)) continue;
    t.count++;
    if (x.kind === "income") t.income += x.amount; else t.expense += x.amount;
  }
  return t;
}

/** Contas fixas ativas que ainda não viraram movimento nem foram pagas naquele mês. */
function unlaunchedBills(bills: RecurringBill[], transactions: Transaction[], month: string) {
  return bills.reduce((sum, bill) => {
    if (!bill.active || bill.paidMonths.includes(month)) return sum;
    const linked = transactions.some((t) => t.recurringBillId === bill.id && t.dueDate?.slice(0, 7) === month);
    return linked ? sum : sum + bill.amount;
  }, 0);
}

/** Média de entradas e saídas dos (até) 3 últimos meses fechados que têm movimentos. */
export function recentAverage(transactions: Transaction[], currentMonth: string) {
  const months = [...new Set(transactions.filter((t) => t.scope === "personal" && t.date.slice(0, 7) < currentMonth).map((t) => t.date.slice(0, 7)))].sort().slice(-3);
  if (!months.length) return { income: 0, expense: 0, months: 0 };
  const totals = months.map((m) => monthTotals(transactions, m));
  return {
    income: round2(totals.reduce((s, t) => s + t.income, 0) / months.length),
    expense: round2(totals.reduce((s, t) => s + t.expense, 0) / months.length),
    months: months.length,
  };
}

/**
 * Projeta `count` meses a partir de `fromMonth`.
 * - Mês atual e passados: o que está registrado (+ contas fixas ainda não lançadas, de hoje em diante).
 * - Meses futuros, no modo "average": o que está registrado, mas nunca menos que a média dos últimos meses
 *   (assim um mês vazio não parece um mês sem salário nem sem gastos).
 */
export function projectSimulation(input: { transactions: Transaction[]; recurringBills: RecurringBill[]; items: SimItem[]; mode: BaseMode; fromMonth: string; count: number; currentMonth: string }): SimRow[] {
  const { transactions, recurringBills, items, mode, fromMonth, count, currentMonth } = input;
  const avg = recentAverage(transactions, currentMonth);
  const rows: SimRow[] = [];
  for (let i = 0; i < count; i++) {
    const month = addMonths(fromMonth, i);
    const reg = monthTotals(transactions, month);
    const bills = month >= currentMonth ? unlaunchedBills(recurringBills, transactions, month) : 0;
    let baseIncome = reg.income;
    let baseExpense = reg.expense + bills;
    let estimated = false;
    if (mode === "average" && month > currentMonth && avg.months > 0) {
      baseIncome = Math.max(baseIncome, avg.income);
      baseExpense = Math.max(baseExpense, avg.expense);
      estimated = true;
    }
    const simIncome = items.reduce((s, it) => it.kind === "income" ? s + simAmountForMonth(it, month) : s, 0);
    const simExpense = items.reduce((s, it) => it.kind === "expense" ? s + simAmountForMonth(it, month) : s, 0);
    const baseBalance = round2(baseIncome - baseExpense);
    const balance = round2(baseIncome + simIncome - (baseExpense + simExpense));
    rows.push({
      month, estimated,
      baseIncome: round2(baseIncome), baseExpense: round2(baseExpense), baseBalance,
      simIncome: round2(simIncome), simExpense: round2(simExpense),
      income: round2(baseIncome + simIncome), expense: round2(baseExpense + simExpense),
      balance, diff: round2(balance - baseBalance),
    });
  }
  return rows;
}

/** Transforma um item do cenário em movimentos de verdade (um por mês). Despesas entram como pendentes. */
export function simItemToTransactions(item: SimItem, now = new Date()): Transaction[] {
  const day = now.getDate();
  return Array.from({ length: item.months }, (_, i) => {
    const date = dayInMonth(addMonths(item.startMonth, i), day);
    return {
      id: createId(), kind: item.kind, amount: item.amount, merchant: item.label,
      category: item.kind === "expense" ? "Outros" : "Outras receitas",
      date, dueDate: item.kind === "expense" ? date : "", paid: item.kind === "income",
      priority: "medium", notes: "Veio da simulação", receiptUri: "", scope: "personal", account: "main",
      createdAt: now.toISOString(),
    } satisfies Transaction;
  });
}
