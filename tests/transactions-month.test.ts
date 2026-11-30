import { describe, expect, it } from "vitest";
import { addMonths, changeTransactionDate, dayInMonth, duplicateTransaction, monthLabel } from "../lib/finance-extra";
import { daysBetweenKeys, formatDateKey, shiftDateKey } from "../lib/format";
import { normalizeCreatedAt, normalizePlace } from "../lib/transaction-fields";
import type { Transaction } from "../lib/app-data";

const base: Transaction = {
  id: "t1", kind: "expense", amount: 900, merchant: "Aluguel", place: "Imobiliária Central", category: "Moradia",
  date: "2026-11-30", dueDate: "2026-11-10", paid: true, priority: "high", notes: "Contrato até 2027", receiptUri: "data:image/jpeg;base64,AAAA",
  receiptId: "r1", receiptMimeType: "image/jpeg", scope: "personal", account: "main", installment: "2/6", installmentGroup: "g1", recurringBillId: "b1",
  createdAt: "2026-11-01T10:00:00.000Z",
};

describe("meses", () => {
  it("anda entre os meses e vira o ano", () => {
    expect(addMonths("2026-11", 1)).toBe("2026-12");
    expect(addMonths("2026-12", 1)).toBe("2027-01");
    expect(addMonths("2026-01", -1)).toBe("2025-12");
  });
  it("escreve o nome do mês", () => { expect(monthLabel("2026-12")).toBe("Dezembro de 2026"); });
  it("o dia 31 vira o último dia de um mês menor", () => {
    expect(dayInMonth("2027-02", 31)).toBe("2027-02-28");
    expect(dayInMonth("2028-02", 31)).toBe("2028-02-29");
  });
});

describe("duplicar movimento", () => {
  const now = new Date("2026-11-30T12:00:00");
  const copy = duplicateTransaction(base, "2026-12", now);
  it("vai para o mês escolhido, no mesmo dia, e o vencimento anda junto", () => {
    expect(copy.date).toBe("2026-12-30");
    expect(copy.dueDate).toBe("2026-12-10");
  });
  it("é um movimento novo, com data de criação de agora", () => {
    expect(copy.id).not.toBe(base.id);
    expect(copy.createdAt).toBe(now.toISOString());
  });
  it("mantém valor, nome, estabelecimento, categoria, prioridade e notas", () => {
    expect(copy).toMatchObject({ amount: 900, merchant: "Aluguel", place: "Imobiliária Central", category: "Moradia", priority: "high", notes: "Contrato até 2027", account: "main", scope: "personal" });
  });
  it("não leva recibo, parcela nem ligação com conta fixa", () => {
    expect(copy.receiptUri).toBe("");
    expect(copy.receiptId).toBeUndefined();
    expect(copy.receiptMimeType).toBeUndefined();
    expect(copy.installment).toBeUndefined();
    expect(copy.installmentGroup).toBeUndefined();
    expect(copy.recurringBillId).toBeUndefined();
  });
  it("despesa copiada para o futuro nasce pendente; no passado, mantém o estado", () => {
    expect(copy.paid).toBe(false);
    expect(duplicateTransaction(base, "2026-10", now).paid).toBe(true);
  });
  it("receita fica sempre como recebida", () => {
    expect(duplicateTransaction({ ...base, kind: "income", paid: false }, "2027-01", now).paid).toBe(true);
  });
  it("sem vencimento continua sem vencimento", () => {
    expect(duplicateTransaction({ ...base, dueDate: "" }, "2026-12", now).dueDate).toBe("");
  });
  it("dia 31 vai para o último dia do mês seguinte", () => {
    expect(duplicateTransaction({ ...base, date: "2026-01-31", dueDate: "" }, "2026-02", now).date).toBe("2026-02-28");
  });
  it("não altera o movimento original", () => {
    expect(base.receiptId).toBe("r1");
    expect(base.date).toBe("2026-11-30");
  });
});

describe("dados salvos com estabelecimento e data de criação", () => {
  it("movimento antigo (sem os campos) fica sem os campos", () => {
    expect(normalizePlace(undefined)).toBeUndefined();
    expect(normalizeCreatedAt(undefined)).toBeUndefined();
  });
  it("guarda estabelecimento sem espaços nas pontas e com limite de tamanho", () => {
    expect(normalizePlace("  Padaria Pão Quente  ")).toBe("Padaria Pão Quente");
    expect(normalizePlace("x".repeat(200))).toHaveLength(80);
    expect(normalizePlace("   ")).toBeUndefined();
  });
  it("guarda a data de criação válida", () => {
    expect(normalizeCreatedAt("2026-11-05T09:30:00.000Z")).toBe("2026-11-05T09:30:00.000Z");
  });
  it("descarta valores inválidos sem quebrar nada", () => {
    expect(normalizePlace(42)).toBeUndefined();
    expect(normalizeCreatedAt("ontem")).toBeUndefined();
    expect(normalizeCreatedAt(123)).toBeUndefined();
    expect(normalizeCreatedAt("")).toBeUndefined();
  });
});

describe("mudar a data de um movimento", () => {
  const t: Transaction = { ...base, date: "2026-11-30", dueDate: "2026-12-05" };
  it("outro mês: mantém o dia (ou o último dia) e o vencimento anda os mesmos meses", () => {
    expect(changeTransactionDate(t, { kind: "month", month: "2027-02" })).toEqual({ date: "2027-02-28", dueDate: "2027-03-05" });
    expect(changeTransactionDate(t, { kind: "month", month: "2026-10" })).toEqual({ date: "2026-10-30", dueDate: "2026-11-05" });
  });
  it("data exata: o vencimento anda o mesmo número de dias", () => {
    expect(changeTransactionDate(t, { kind: "date", date: "2026-12-05" })).toEqual({ date: "2026-12-05", dueDate: "2026-12-10" });
    expect(changeTransactionDate(t, { kind: "date", date: "2026-11-25" })).toEqual({ date: "2026-11-25", dueDate: "2026-11-30" });
  });
  it("somar dias: para frente e para trás, virando mês e ano", () => {
    expect(changeTransactionDate(t, { kind: "days", days: 7 })).toEqual({ date: "2026-12-07", dueDate: "2026-12-12" });
    expect(changeTransactionDate(t, { kind: "days", days: -30 })).toEqual({ date: "2026-10-31", dueDate: "2026-11-05" });
    expect(changeTransactionDate({ ...t, date: "2026-12-30", dueDate: "" }, { kind: "days", days: 3 })).toEqual({ date: "2027-01-02", dueDate: "" });
  });
  it("sem vencimento continua sem vencimento", () => {
    expect(changeTransactionDate({ ...t, dueDate: "" }, { kind: "date", date: "2026-12-01" }).dueDate).toBe("");
  });
  it("não altera o movimento original", () => {
    changeTransactionDate(t, { kind: "days", days: 10 });
    expect(t.date).toBe("2026-11-30");
  });
});

describe("datas: formato e contas com dias", () => {
  it("escreve a data nos três formatos", () => {
    expect(formatDateKey("2026-11-30", "text")).toBe("30 de nov");
    expect(formatDateKey("2026-11-05", "numeric")).toBe("05/11/2026");
    expect(formatDateKey("2026-11-05", "compact")).toBe("05/11");
    expect(formatDateKey("2026-11-05T10:00:00.000Z", "numeric")).toBe("05/11/2026");
  });
  it("data vazia ou estranha não quebra", () => {
    expect(formatDateKey("", "numeric")).toBe("Sem data");
    expect(formatDateKey("lixo", "numeric")).toBe("lixo");
  });
  it("soma dias e conta a distância entre datas", () => {
    expect(shiftDateKey("2026-12-31", 1)).toBe("2027-01-01");
    expect(shiftDateKey("2026-03-01", -1)).toBe("2026-02-28");
    expect(daysBetweenKeys("2026-11-30", "2026-12-05")).toBe(5);
    expect(daysBetweenKeys("2026-12-05", "2026-11-30")).toBe(-5);
    expect(daysBetweenKeys("2026-01-01", "2027-01-01")).toBe(365);
  });
});
