import { afterEach, describe, expect, it, vi } from "vitest";
import { markTransactionPaid, paidMessage, payBill, payBillUndoable, setTransactionPaid } from "../lib/finance-extra";
import type { AppData, RecurringBill, Transaction } from "../lib/app-data";

const bill = (extra: Partial<RecurringBill> = {}): RecurringBill => ({ id: "b1", name: "Aluguel", amount: 900, category: "Moradia", dueDay: 10, account: "main", paidMonths: [], active: true, ...extra });
const tx = (extra: Partial<Transaction> = {}): Transaction => ({ id: "t1", kind: "expense", amount: 900, merchant: "Aluguel", category: "Moradia", date: "2026-11-02", dueDate: "2026-11-10", paid: false, priority: "medium", notes: "", receiptUri: "", scope: "personal", account: "main", recurringBillId: "b1", ...extra });
const world = (bills: RecurringBill[], transactions: Transaction[] = []) => ({ currency: "BRL", recurringBills: bills, transactions } as unknown as AppData);

afterEach(() => { vi.useRealTimers(); });

describe("pagar conta fixa com desfazer", () => {
  it("pagar cria o movimento e o desfazer apaga ele e devolve a conta para a pagar", () => {
    vi.useFakeTimers(); vi.setSystemTime(new Date("2026-11-05T12:00:00"));
    const before = world([bill()]);
    const r = payBillUndoable(before, bill(), "2026-11")!;
    expect(r.next.transactions).toHaveLength(1);
    expect(r.next.transactions[0]).toMatchObject({ merchant: "Aluguel", amount: 900, paid: true, recurringBillId: "b1" });
    expect(r.next.recurringBills[0].paidMonths).toEqual(["2026-11"]);
    const undone = r.undo(r.next);
    expect(undone.transactions).toEqual([]);
    expect(undone.recurringBills[0].paidMonths).toEqual([]);
  });
  it("se já existe um pendente da conta, só marca como pago, e o desfazer volta para pendente", () => {
    const before = world([bill()], [tx()]);
    const r = payBillUndoable(before, bill(), "2026-11")!;
    expect(r.next.transactions).toHaveLength(1);
    expect(r.next.transactions[0].paid).toBe(true);
    expect(r.next.recurringBills[0].paidMonths).toEqual(["2026-11"]);
    const undone = r.undo(r.next);
    expect(undone.transactions).toHaveLength(1);
    expect(undone.transactions[0].paid).toBe(false);
    expect(undone.recurringBills[0].paidMonths).toEqual([]);
  });
  it("o desfazer funciona quando o pagamento é aplicado depois, com o mesmo id", () => {
    vi.useFakeTimers(); vi.setSystemTime(new Date("2026-11-05T12:00:00"));
    const start = world([bill()]);
    const r = payBillUndoable(start, bill(), "2026-11", "fixo-1")!;
    const applied = payBill(start, bill(), "2026-11", "fixo-1");
    expect(applied.transactions[0].id).toBe("fixo-1");
    const undone = r.undo(applied);
    expect(undone.transactions).toEqual([]);
    expect(undone.recurringBills[0].paidMonths).toEqual([]);
  });
  it("conta que já estava paga não faz nada", () => {
    const before = world([bill({ paidMonths: ["2026-11"] })]);
    expect(payBillUndoable(before, bill({ paidMonths: ["2026-11"] }), "2026-11")).toBeNull();
  });
  it("o desfazer não mexe no que a pessoa fez depois", () => {
    vi.useFakeTimers(); vi.setSystemTime(new Date("2026-11-05T12:00:00"));
    const r = payBillUndoable(world([bill()]), bill(), "2026-11")!;
    const other = tx({ id: "outro", merchant: "Mercado", recurringBillId: undefined, dueDate: "", paid: true });
    const mid = { ...r.next, transactions: [other, ...r.next.transactions] };
    const undone = r.undo(mid);
    expect(undone.transactions.map((t) => t.id)).toEqual(["outro"]);
  });
  it("dois toques seguidos não criam dois pagamentos", () => {
    const r = payBillUndoable(world([bill()]), bill(), "2026-11")!;
    expect(payBillUndoable(r.next, bill(), "2026-11")).toBeNull();
    expect(payBill(r.next, bill(), "2026-11")).toBe(r.next);
  });
});

describe("marcar como paga e voltar", () => {
  it("vai e volta, acertando o Paga da conta fixa", () => {
    const start = world([bill()], [tx()]);
    const paid = markTransactionPaid(start, "t1");
    expect(paid.transactions[0].paid).toBe(true);
    expect(paid.recurringBills[0].paidMonths).toEqual(["2026-11"]);
    const back = setTransactionPaid(paid, "t1", false);
    expect(back.transactions[0].paid).toBe(false);
    expect(back.recurringBills[0].paidMonths).toEqual([]);
  });
  it("sem mudança, devolve o mesmo objeto", () => {
    const start = world([bill()], [tx({ paid: true })]);
    expect(setTransactionPaid(start, "t1", true)).toBe(start);
    expect(setTransactionPaid(start, "nao-existe", false)).toBe(start);
  });
});

describe("mensagem depois de pagar", () => {
  it("diz o que aconteceu com o saldo", () => {
    const plain = (s: string) => s.replace(/\u00a0/g, " ");
    expect(plain(paidMessage("Aluguel", 900))).toBe("Aluguel paga: R$ 900,00 já saiu do saldo.");
    expect(plain(paidMessage("", 50.5))).toBe("Despesa paga: R$ 50,50 já saiu do saldo.");
  });
});

import { selectionTotals } from "../lib/finance-extra";
describe("soma dos escolhidos", () => {
  it("soma despesas, receitas e o que falta pagar", () => {
    const r = selectionTotals([
      { kind: "expense", amount: 100.1, paid: false },
      { kind: "expense", amount: 50.2, paid: true },
      { kind: "income", amount: 400, paid: true },
    ]);
    expect(r).toEqual({ expense: 150.3, income: 400, pending: 100.1, net: 249.7 });
    expect(selectionTotals([])).toEqual({ expense: 0, income: 0, pending: 0, net: 0 });
  });
});
