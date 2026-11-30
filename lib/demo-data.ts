import type { AppData, RecurringBill, Transaction } from "./app-data";
import { monthKey } from "./finance-extra";
import { localDateKey } from "./format";

const DEMO = "demo-";
const day = (offset: number) => { const d = new Date(); d.setDate(d.getDate() + offset); return localDateKey(d); };
/** Movimentos recentes ficam sempre dentro do mês atual: o resumo do mês do exemplo não abre vazio no começo do mês. */
const demoDay = (offset: number) => day(offset > -20 ? Math.max(offset, -(new Date().getDate() - 1)) : offset);

/**
 * Conta fixa de exemplo que vence daqui a `days` dias. Se esse vencimento cai no mês que vem, o deste mês
 * já passou: entra como paga, para o exemplo nunca abrir com conta vencida.
 */
export function demoBill(id: string, name: string, amount: number, category: string, days: number, now = new Date()): RecurringBill {
  const due = new Date(now);
  due.setDate(due.getDate() + days);
  const nextMonth = due.getMonth() !== now.getMonth() || due.getFullYear() !== now.getFullYear();
  return { id: DEMO + id, name, amount, category, dueDay: due.getDate(), account: "main", paidMonths: nextMonth ? [monthKey(now)] : [], active: true };
}

/** Olha todas as listas: o aviso "remover exemplos" continua até sair tudo (contas, metas, tarefas...). */
export const hasDemoData = (data: AppData) => [data.transactions, data.recurringBills, data.goals, data.debts, data.habits, data.tasks, data.notes, data.studySubjects, data.studyItems, data.healthLogs]
  .some((list: { id: string }[]) => list.some((x) => x.id.startsWith(DEMO)));

/** Dados de exemplo para explorar o Dá Conta. Todos os IDs começam com "demo-" e podem ser removidos de uma vez. */
export function addDemoData(data: AppData): AppData {
  if (hasDemoData(data)) return data;
  const tx = (id: string, kind: "expense" | "income", amount: number, merchant: string, category: string, offset: number, extra: Partial<Transaction> = {}): Transaction => ({ id: DEMO + id, kind, amount, merchant, category, date: demoDay(offset), dueDate: "", paid: true, priority: "medium", notes: "Exemplo", receiptUri: "", scope: "personal", account: "main", ...extra });
  const transactions: Transaction[] = [
    tx("t1", "income", 3200, "Salário", "Salário", -4),
    tx("t2", "expense", 186.4, "Mercado", "Mercado", -3),
    tx("t3", "expense", 42.9, "iFood", "Delivery", -2, { account: "card" }),
    tx("t4", "expense", 150, "Posto de gasolina", "Combustível", -1, { account: "card" }),
    tx("t5", "expense", 23.5, "Uber", "Transporte", 0),
    tx("t6", "income", 350, "Freela de planilha", "Freela", -6),
    tx("t7", "expense", 89.9, "Farmácia", "Saúde", -8),
    tx("t8", "expense", 2100, "Mercado do mês passado", "Mercado", -35),
    tx("t9", "income", 3200, "Salário", "Salário", -34),
  ];
  // Não duplica hábitos que a pessoa já criou com o mesmo nome (ex.: escolhidos no onboarding).
  const demoHabits = ([
    { id: DEMO + "h1", name: "Beber 2 litros de água", weekdays: [0, 1, 2, 3, 4, 5, 6], reminderTime: "09:00", priority: "medium", archived: false, goalLabel: "Mais energia" },
    { id: DEMO + "h2", name: "Ler 10 páginas", weekdays: [0, 1, 2, 3, 4, 5, 6], reminderTime: "21:00", priority: "low", archived: false, goalLabel: "12 livros no ano" },
  ] as AppData["habits"]).filter((h) => !data.habits.some((x) => x.name.trim().toLocaleLowerCase("pt-BR") === h.name.toLocaleLowerCase("pt-BR")));
  const demoIds = new Set(demoHabits.map((h) => h.id));
  const habitDays = [-6, -5, -4, -3, -2, -1].map(day);
  const completedByDate = { ...data.completedByDate };
  // Só marca dias de hábitos de exemplo que entraram; senão a sequência aparece inflada.
  habitDays.forEach((d, i) => { const add = [DEMO + "h1", ...(i % 2 ? [DEMO + "h2"] : [])].filter((id) => demoIds.has(id)); if (add.length) completedByDate[d] = [...(completedByDate[d] ?? []), ...add]; });
  return {
    ...data,
    transactions: [...transactions, ...data.transactions],
    recurringBills: [
      demoBill("b1", "Aluguel", 900, "Moradia", 3),
      demoBill("b2", "Internet", 99.9, "Contas da casa", 12),
      ...data.recurringBills,
    ],
    goals: [{ id: DEMO + "g1", name: "Reserva de emergência", target: 6000, saved: 1450, deadline: day(240) }, ...data.goals],
    debts: [{ id: DEMO + "d1", name: "Notebook parcelado", total: 1800, paid: 600, monthly: 150, interest: 0 }, ...data.debts],
    habits: [...demoHabits, ...data.habits],
    completedByDate,
    tasks: [
      { id: DEMO + "k1", title: "Enviar currículo", description: "Exemplo", status: "next", priority: "high", dueDate: day(0), project: "Carreira", linkedBudgetId: "", remindAtDue: true, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() },
      { id: DEMO + "k2", title: "Revisar orçamento do mês", description: "Exemplo", status: "backlog", priority: "medium", dueDate: day(3), project: "", linkedBudgetId: "", remindAtDue: false, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() },
      ...data.tasks,
    ],
    notes: [{ id: DEMO + "n1", title: "Ideias para economizar", body: "Levar marmita 3x por semana. Cancelar um streaming. Comparar preço do mercado.", tags: ["finanças"], project: "", relatedTaskId: "", createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() }, ...data.notes],
    studySubjects: [{ id: DEMO + "s1", name: "Estatística" }, ...data.studySubjects],
    studyItems: [{ id: DEMO + "i1", subjectId: DEMO + "s1", title: "Prova 2 de Estatística", kind: "exam", dueDate: day(2), done: false }, ...data.studyItems],
    healthLogs: [{ id: DEMO + "w1", kind: "hydration", date: day(0), amountMl: 1250, durationMinutes: 0, notes: "" }, { id: DEMO + "w2", kind: "workout", date: day(-1), amountMl: 0, durationMinutes: 45, notes: "Academia" }, ...data.healthLogs],
  };
}

export function removeDemoData(data: AppData): AppData {
  const keep = <T extends { id: string }>(list: T[]) => list.filter((x) => !x.id.startsWith(DEMO));
  const completedByDate: Record<string, string[]> = {};
  Object.entries(data.completedByDate).forEach(([d, ids]) => { const rest = ids.filter((id) => !id.startsWith(DEMO)); if (rest.length) completedByDate[d] = rest; });
  // Pagamentos feitos a partir de contas fixas de exemplo também são de exemplo.
  const transactions = keep(data.transactions).filter((t) => !t.recurringBillId?.startsWith(DEMO));
  return { ...data, transactions, recurringBills: keep(data.recurringBills), goals: keep(data.goals), debts: keep(data.debts), habits: keep(data.habits), tasks: keep(data.tasks), notes: keep(data.notes), studySubjects: keep(data.studySubjects), studyItems: keep(data.studyItems), healthLogs: keep(data.healthLogs), completedByDate };
}
