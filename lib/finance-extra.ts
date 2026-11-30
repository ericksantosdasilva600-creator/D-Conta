import type { AppData, CreditCard, RecurringBill, Transaction, TransactionKind } from "./app-data";
import { createId, daysBetweenKeys, isValidDateKey, localDateKey, localDayOf, money, shiftDateKey } from "./format";

export const monthKey = (date = new Date()) => localDateKey(date).slice(0, 7);

export function addMonths(month: string, delta: number) {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return monthKey(d);
}

export function dayInMonth(month: string, day: number) {
  const [y, m] = month.split("-").map(Number);
  const last = new Date(y, m, 0).getDate();
  return `${month}-${String(Math.min(day, last)).padStart(2, "0")}`;
}

export function monthLabel(month: string) {
  const [y, m] = month.split("-").map(Number);
  const label = new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric" }).format(new Date(y, m - 1, 1));
  return label.charAt(0).toUpperCase() + label.slice(1);
}

/** Mês da fatura em que uma compra no cartão entra. */
export function invoiceMonthFor(date: string, card: CreditCard) {
  const month = date.slice(0, 7);
  const day = Number(date.slice(8, 10));
  return day > card.closingDay ? addMonths(month, 1) : month;
}

export function invoiceDueDate(invoiceMonth: string, card: CreditCard) {
  return dayInMonth(card.dueDay <= card.closingDay ? addMonths(invoiceMonth, 1) : invoiceMonth, card.dueDay);
}

export function cardInvoices(transactions: Transaction[], card: CreditCard) {
  const map = new Map<string, Transaction[]>();
  for (const t of transactions) {
    if (t.account !== "card" || t.kind !== "expense") continue;
    const key = invoiceMonthFor(t.date, card);
    map.set(key, [...(map.get(key) ?? []), t]);
  }
  return [...map.entries()].map(([month, items]) => ({ month, items, total: items.reduce((s, t) => s + t.amount, 0), dueDate: invoiceDueDate(month, card) })).sort((a, b) => a.month.localeCompare(b.month));
}

export function currentInvoiceMonth(card: CreditCard, today = localDateKey()) {
  return invoiceMonthFor(today, card);
}

/** Divide uma compra parcelada em N movimentos mensais. */
export function splitInstallments(base: Transaction, count: number, card?: CreditCard): Transaction[] {
  if (count <= 1) return [base];
  const group = base.installmentGroup ?? createId();
  const cents = Math.round(base.amount * 100);
  const each = Math.floor(cents / count);
  const day = Number(base.date.slice(8, 10));
  const useCard = Boolean(card && base.account === "card");
  const firstInvoice = useCard && card ? invoiceMonthFor(base.date, card) : "";
  const dueDay = base.dueDate && isValidDateKey(base.dueDate) ? Number(base.dueDate.slice(8, 10)) : 0;
  return Array.from({ length: count }, (_, i) => {
    const month = addMonths(base.date.slice(0, 7), i);
    let date = dayInMonth(month, day);
    // Em meses curtos (fevereiro) o dia 29–31 vira 28 e pode cair antes do fechamento:
    // a parcela iria para a mesma fatura da anterior. Cada parcela fica em uma fatura.
    if (useCard && card && i > 0) {
      const target = addMonths(firstInvoice, i);
      if (invoiceMonthFor(date, card) !== target) date = `${target}-01`;
    }
    const dueDate = dueDay ? dayInMonth(addMonths(base.dueDate.slice(0, 7), i), dueDay) : base.dueDate;
    const amount = (i === 0 ? cents - each * (count - 1) : each) / 100;
    return { ...base, id: i === 0 ? base.id : createId(), date, dueDate, amount, installment: `${i + 1}/${count}`, installmentGroup: group };
  });
}

export function billStatus(bill: RecurringBill, month = monthKey(), today = localDateKey()) {
  const dueDate = dayInMonth(month, bill.dueDay);
  const paid = bill.paidMonths.includes(month);
  const days = Math.round((new Date(`${dueDate}T00:00:00`).getTime() - new Date(`${today}T00:00:00`).getTime()) / 86400000);
  return { dueDate, paid, days, overdue: !paid && days < 0 };
}

export function payBill(data: AppData, bill: RecurringBill, month = monthKey(), newId: string = createId()): AppData {
  // Confere o dado atual, não o da tela: dois toques rápidos não criam dois pagamentos.
  const current = data.recurringBills.find((b) => b.id === bill.id) ?? bill;
  if (current.paidMonths.includes(month)) return data;
  // Já existe um pagamento pendente dessa conta no mês: marca ele como pago em vez de criar outro.
  const pending = data.transactions.find((t) => !t.paid && t.recurringBillId === bill.id && t.dueDate?.slice(0, 7) === month);
  if (pending) return markTransactionPaid(data, pending.id);
  const today = localDateKey();
  const transaction: Transaction = {
    id: newId, kind: "expense", amount: bill.amount, merchant: bill.name, category: bill.category,
    date: today, dueDate: dayInMonth(month, bill.dueDay), paid: true, priority: "medium", notes: "Conta fixa",
    receiptUri: "", scope: "personal", account: bill.account, recurringBillId: bill.id, createdAt: new Date().toISOString(),
  };
  return {
    ...data,
    transactions: [transaction, ...data.transactions],
    recurringBills: data.recurringBills.map((b) => b.id === bill.id ? { ...b, paidMonths: [...b.paidMonths, month] } : b),
  };
}

/** Marca uma despesa como paga; se for o pagamento de uma conta fixa, a conta também fica "Paga" no mês. */
/** Marca um movimento como pago (ou volta para pendente) e acerta o "Paga" da conta fixa ligada a ele. */
export function setTransactionPaid(data: AppData, transactionId: string, paid: boolean): AppData {
  const t = data.transactions.find((x) => x.id === transactionId);
  if (!t || t.paid === paid) return data;
  const next = { ...data, transactions: data.transactions.map((x) => x.id === transactionId ? { ...x, paid } : x) };
  return syncBillPaid(next, t.recurringBillId, t.dueDate?.slice(0, 7));
}

export function markTransactionPaid(data: AppData, transactionId: string): AppData {
  return setTransactionPaid(data, transactionId, true);
}

/** O que a pessoa lê depois de pagar: diz o que aconteceu com o saldo. */
export function paidMessage(name: string, amount: number, currency = "BRL") {
  return `${name || "Despesa"} paga: ${money(amount, currency)} já saiu do saldo.`;
}

/**
 * Paga uma conta fixa e devolve também como desfazer. O pagamento pode criar um movimento novo ou marcar como
 * pago um pendente que já existia; o desfazer apaga o novo ou volta o pendente. Devolve null se já estava paga.
 */
export function payBillUndoable(data: AppData, bill: RecurringBill, month = monthKey(), newId?: string): { next: AppData; undo: (current: AppData) => AppData; message: string } | null {
  const next = payBill(data, bill, month, newId);
  if (next === data) return null;
  const message = paidMessage(bill.name, bill.amount, data.currency);
  const created = next.transactions.find((t) => !data.transactions.some((x) => x.id === t.id));
  if (created) return { next, message, undo: (current) => removeTransactionAndUnpay(current, created.id) };
  const flipped = next.transactions.find((t) => t.paid && data.transactions.some((x) => x.id === t.id && !x.paid));
  return { next, message, undo: (current) => flipped ? setTransactionPaid(current, flipped.id, false) : current };
}

/** Despesa pendente que já aparece como a própria conta fixa (ativa) naquele mês: não mostrar duas vezes. */
export function shownAsBill(bills: RecurringBill[], t: Transaction, months: string[]): boolean {
  if (!t.recurringBillId || !t.dueDate) return false;
  const month = t.dueDate.slice(0, 7);
  return months.includes(month) && bills.some((b) => b.id === t.recurringBillId && b.active && !b.paidMonths.includes(month));
}

/** Remove um movimento; se ele era o pagamento de uma conta fixa, a conta volta a ficar "a pagar" naquele mês. */
export function removeTransactionAndUnpay(data: AppData, transactionId: string): AppData {
  const removed = data.transactions.find((t) => t.id === transactionId);
  const transactions = data.transactions.filter((t) => t.id !== transactionId);
  const billId = removed?.recurringBillId;
  const month = removed?.dueDate?.slice(0, 7);
  if (!billId || !month) return { ...data, transactions };
  return syncBillPaid({ ...data, transactions }, billId, month);
}

/** Deixa o "Paga" de uma conta fixa num mês de acordo com os movimentos pagos ligados a ela. */
export function syncBillPaid(data: AppData, billId: string | undefined, month: string | undefined): AppData {
  if (!billId || !month) return data;
  const paid = data.transactions.some((t) => t.paid && t.recurringBillId === billId && t.dueDate?.slice(0, 7) === month);
  const bill = data.recurringBills.find((b) => b.id === billId);
  if (!bill || bill.paidMonths.includes(month) === paid) return data;
  return {
    ...data,
    recurringBills: data.recurringBills.map((b) => b.id === billId ? { ...b, paidMonths: paid ? [...b.paidMonths, month] : b.paidMonths.filter((m) => m !== month) } : b),
  };
}

const CATEGORY_WORDS: [RegExp, string][] = [
  // "mercado livre" e "mercado pago" vêm antes da regra de Mercado para não virarem compra de supermercado.
  [/mercado\s*livre|mercado\s*pago/, "Compras"],
  [/mercado|supermercado|atacad|feira|hortifruti|padaria|açougue|acougue/, "Mercado"],
  [/ifood|delivery|rappi|pizza|lanche|hamb[uú]rguer|restaurante|almo[cç]o|jantar|caf[eé]/, "Alimentação"],
  [/gasolina|combust[ií]vel|posto|etanol|diesel|[aá]lcool/, "Combustível"],
  [/uber|\b99\b|[oô]nibus|metr[oô]|passagem|t[aá]xi|estacionamento|ped[aá]gio/, "Transporte"],
  [/aluguel|condom[ií]nio|iptu/, "Moradia"],
  [/luz|energia|[aá]gua|internet|\bg[aá]s\b|telefone|celular|conta de/, "Contas da casa"],
  [/farm[aá]cia|rem[eé]dio|m[eé]dico|consulta|dentista|exame|academia/, "Saúde"],
  [/faculdade|curso|mensalidade|livro|escola|apostila/, "Educação"],
  [/netflix|spotify|assinatura|prime|disney|youtube|icloud/, "Assinaturas"],
  [/cinema|\bbar\b|show|festa|cerveja|lazer|jogo/, "Lazer"],
  [/roupa|loja|shopping|presente|amazon|shopee|mercado livre/, "Compras"],
];
const INCOME_WORDS: [RegExp, string][] = [
  [/sal[aá]rio|pagamento do trabalho/, "Salário"],
  [/13\s*º|d[eé]cimo/, "13º salário"],
  [/f[eé]rias/, "Férias"],
  [/pix/, "Pix recebido"],
  [/freela|bico|servi[cç]o/, "Freela"],
  [/b[oô]nus|bonifica/, "Bonificação"],
  [/rendimento|dividendo|juros/, "Rendimentos"],
];

export type ParsedPhrase = { kind: TransactionKind; amount: number; category: string; merchant: string; account: "main" | "card" | "cash"; date?: string };

/** Entende frases como "gastei 45 no mercado" ou "recebi 2000 de salário". Tudo local, sem IA externa. */
export function parsePhrase(text: string): ParsedPhrase | null {
  const raw = text.trim();
  if (!raw) return null;
  const lower = raw.toLocaleLowerCase("pt-BR");
  // Número seguido de º/ª (ex.: "13º") é ordinal, não valor.
  const numberMatch = lower.match(/(?:^|[^\d.,])(\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?|\d+(?:[.,]\d{1,2})?)(?!\d|\s*[º°ª])/);
  if (!numberMatch) return null;
  const amount = Number(numberMatch[1].replace(/\.(?=\d{3})/g, "").replace(",", "."));
  if (!Number.isFinite(amount) || amount <= 0) return null;
  // Classifica só pelas palavras: o valor digitado (ex.: 130, 99) não pode virar "13º salário" nem "Transporte".
  const words = lower.replace(numberMatch[0], " ");
  const income = /\b(recebi|ganhei|entrou|caiu|recebido|ganho|sal[aá]rio)\b/.test(lower);
  const kind: TransactionKind = income ? "income" : "expense";
  const table = income ? INCOME_WORDS : CATEGORY_WORDS;
  let category = income ? "Outras receitas" : "Outros";
  for (const [re, cat] of table) if (re.test(words)) { category = cat; break; }
  // Tira "hoje/ontem" e a forma de pagamento antes de achar o local ("no mercado ontem no cartão" → "mercado").
  const placeText = raw.replace(/\s+(?:hoje|ontem|no cart[aã]o|no cr[eé]dito|no d[eé]bito|no pix|em dinheiro)(?=\s|$)/gi, " ").trim();
  const place = placeText.match(/\b(?:no|na|em|de|do|da|com|pro|pra|para)\s+([^\d,]+?)\s*$/i);
  let merchant = place ? place[1].trim() : "";
  merchant = merchant.replace(/^(o|a|os|as)\s+/i, "");
  if (!merchant) merchant = category;
  merchant = merchant.charAt(0).toUpperCase() + merchant.slice(1);
  const account = /cart[aã]o|cr[eé]dito/.test(lower) ? "card" : /dinheiro|esp[eé]cie/.test(lower) ? "cash" : "main";
  let date: string | undefined;
  if (/\bontem\b/.test(lower)) { const d = new Date(); d.setDate(d.getDate() - 1); date = localDateKey(d); }
  return { kind, amount, category, merchant, account, ...(date ? { date } : {}) };
}

export function guessCategory(description: string, kind: TransactionKind) {
  const lower = description.toLocaleLowerCase("pt-BR");
  for (const [re, cat] of kind === "income" ? INCOME_WORDS : CATEGORY_WORDS) if (re.test(lower)) return cat;
  return kind === "income" ? "Outras receitas" : "Outros";
}

export type StatementRow = { date: string; amount: number; description: string; kind: TransactionKind; category: string };

function toDateKey(value: string) {
  const v = value.trim();
  let key = "";
  let m = v.match(/^(\d{4})(\d{2})(\d{2})/);
  if (m) key = `${m[1]}-${m[2]}-${m[3]}`;
  else if ((m = v.match(/^(\d{4})-(\d{2})-(\d{2})/))) key = `${m[1]}-${m[2]}-${m[3]}`;
  else if ((m = v.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})/))) key = `${m[3].length === 2 ? `20${m[3]}` : m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
  // Data que não existe (31/02, mês 25...) é descartada: salvar assim travaria o app na próxima abertura.
  return isValidDateKey(key) ? key : "";
}

function toNumber(value: string) {
  const v = value.trim().replace(/[R$\s]/g, "");
  const normalized = /,\d{1,2}$/.test(v) || /^-?\d{1,3}(\.\d{3})+$/.test(v) ? v.replace(/\./g, "").replace(",", ".") : v.replace(/,/g, "");
  return Number(normalized);
}

/** Lê extrato bancário em OFX ou CSV (Nubank, Inter, Itaú, BB e outros). */
export function parseStatement(text: string): StatementRow[] {
  const rows: StatementRow[] = [];
  if (/<OFX>|<STMTTRN>/i.test(text)) {
    const blocks = text.split(/<STMTTRN>/i).slice(1);
    for (const block of blocks) {
      const tag = (name: string) => block.match(new RegExp(`<${name}>([^<\\r\\n]+)`, "i"))?.[1]?.trim() ?? "";
      const amount = toNumber(tag("TRNAMT"));
      const date = toDateKey(tag("DTPOSTED"));
      const description = tag("MEMO") || tag("NAME") || "Movimento do extrato";
      if (!date || !Number.isFinite(amount) || amount === 0) continue;
      const kind: TransactionKind = amount < 0 ? "expense" : "income";
      rows.push({ date, amount: Math.abs(amount), description, kind, category: guessCategory(description, kind) });
    }
    return rows;
  }
  let lines = text.split(/\r?\n/).filter((l) => l.trim());
  if (!lines.length) return rows;
  // Muitos bancos põem linhas de introdução (nome da conta, período) antes do cabeçalho.
  // Começa na primeira linha, entre as 15 primeiras, que pareça cabeçalho ou movimento.
  const looksLikeHeader = (l: string) => /data|date/i.test(l) && /valor|amount|quantia/i.test(l);
  const looksLikeRow = (l: string) => /\d{1,4}[/-]\d{1,2}[/-]\d{1,4}/.test(l) && /[;,]/.test(l);
  const start = lines.slice(0, 15).findIndex((l) => looksLikeHeader(l) || looksLikeRow(l));
  if (start > 0) lines = lines.slice(start);
  const sep = (lines[0].match(/;/g)?.length ?? 0) > (lines[0].match(/,/g)?.length ?? 0) ? ";" : ",";
  // Respeita aspas: "-45,90" numa planilha separada por vírgula continua sendo um campo só.
  const split = (line: string) => {
    const cells: string[] = [];
    let cell = ""; let quoted = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') { if (quoted && line[i + 1] === '"') { cell += '"'; i++; } else quoted = !quoted; }
      else if (ch === sep && !quoted) { cells.push(cell.trim()); cell = ""; }
      else cell += ch;
    }
    cells.push(cell.trim());
    return cells;
  };
  const header = split(lines[0]).map((h) => h.toLocaleLowerCase("pt-BR"));
  const hasHeader = header.some((h) => /data|date|valor|amount|descri|title|hist/.test(h));
  const find = (re: RegExp, fallback: number) => { const i = header.findIndex((h) => re.test(h)); return i >= 0 ? i : fallback; };
  const isCardStatement = header.includes("title");
  const iDate = hasHeader ? find(/data|date/, 0) : 0;
  const iAmount = hasHeader ? find(/valor|amount|quantia/, 2) : 2;
  // Procura a descrição primeiro pelos nomes mais claros e nunca reaproveita a coluna da data
  // ("Data Lançamento" não é a descrição).
  const findDesc = () => {
    for (const re of [/descri|title|hist|estabelecimento/, /lan[cç]amento/]) {
      const i = header.findIndex((h, idx) => idx !== iDate && idx !== iAmount && re.test(h));
      if (i >= 0) return i;
    }
    return 1;
  };
  const iDesc = hasHeader ? findDesc() : 1;
  for (const line of lines.slice(hasHeader ? 1 : 0)) {
    const cells = split(line);
    const date = toDateKey(cells[iDate] ?? "");
    const value = toNumber(cells[iAmount] ?? "");
    const description = cells[iDesc] || "Movimento do extrato";
    if (!date || !Number.isFinite(value) || value === 0) continue;
    // Faturas de cartão (ex.: Nubank: date,title,amount) trazem compras como valores positivos.
    const kind: TransactionKind = isCardStatement ? (value > 0 ? "expense" : "income") : value < 0 ? "expense" : "income";
    rows.push({ date, amount: Math.abs(value), description, kind, category: guessCategory(description, kind) });
  }
  return rows;
}

export function monthSummary(data: AppData, month: string) {
  const inMonth = data.transactions.filter((t) => t.date.startsWith(month) && t.scope === "personal");
  const income = inMonth.filter((t) => t.kind === "income").reduce((s, t) => s + t.amount, 0);
  const expense = inMonth.filter((t) => t.kind === "expense").reduce((s, t) => s + t.amount, 0);
  const byCategory = new Map<string, number>();
  inMonth.filter((t) => t.kind === "expense").forEach((t) => byCategory.set(t.category, (byCategory.get(t.category) ?? 0) + t.amount));
  const [y, m] = month.split("-").map(Number);
  const daysInMonth = new Date(y, m, 0).getDate();
  let planned = 0; let done = 0;
  for (let d = 1; d <= daysInMonth; d++) {
    const key = `${month}-${String(d).padStart(2, "0")}`;
    if (key > localDateKey()) break;
    const weekday = new Date(`${key}T12:00:00`).getDay();
    const habits = data.habits.filter((h) => !h.archived && h.weekdays.includes(weekday));
    planned += habits.length;
    done += (data.completedByDate[key] ?? []).filter((id) => habits.some((h) => h.id === id)).length;
  }
  const tasksDone = data.tasks.filter((t) => t.status === "done" && localDayOf(t.updatedAt).startsWith(month)).length;
  return { income, expense, balance: income - expense, categories: [...byCategory.entries()].sort((a, b) => b[1] - a[1]), habitRate: planned ? done / planned : null, tasksDone, count: inMonth.length };
}

export const monthDiff = (from: string, to: string) => {
  const [fy, fm] = from.split("-").map(Number);
  const [ty, tm] = to.split("-").map(Number);
  return (ty - fy) * 12 + (tm - fm);
};

/** Como mudar a data: ir para outro mês (mesmo dia), ir para uma data exata, ou somar/tirar dias. */
export type DateChange = { kind: "month"; month: string } | { kind: "date"; date: string } | { kind: "days"; days: number };

/**
 * Novo `date` e `dueDate` de um movimento. O vencimento anda junto: no mesmo número de meses
 * (mantendo o dia) ou no mesmo número de dias, e só existe se o movimento já tinha um.
 */
export function changeTransactionDate(t: Transaction, change: DateChange): Pick<Transaction, "date" | "dueDate"> {
  if (change.kind === "month") {
    const delta = monthDiff(t.date.slice(0, 7), change.month);
    return {
      date: dayInMonth(change.month, Number(t.date.slice(8, 10)) || 1),
      dueDate: t.dueDate ? dayInMonth(addMonths(t.dueDate.slice(0, 7), delta), Number(t.dueDate.slice(8, 10)) || 1) : "",
    };
  }
  const days = change.kind === "days" ? change.days : daysBetweenKeys(t.date, change.date);
  return {
    date: change.kind === "date" ? change.date : shiftDateKey(t.date, days),
    dueDate: t.dueDate ? shiftDateKey(t.dueDate, days) : "",
  };
}

/**
 * Cópia de um movimento para outro mês: mesmo dia (ou o último dia do mês, se ele não existir lá)
 * e o vencimento anda junto. Não leva recibo, parcela nem ligação com conta fixa.
 * Despesa copiada para uma data futura nasce como pendente.
 */
export function duplicateTransaction(t: Transaction, targetMonth: string, now = new Date()): Transaction {
  const {
    receiptId: _receiptId, receiptPendingBase64: _receiptPending, receiptMimeType: _receiptMime,
    installment: _installment, installmentGroup: _installmentGroup, recurringBillId: _recurring, ...rest
  } = t;
  void [_receiptId, _receiptPending, _receiptMime, _installment, _installmentGroup, _recurring];
  const { date, dueDate } = changeTransactionDate(t, { kind: "month", month: targetMonth });
  return {
    ...rest,
    id: createId(),
    date,
    dueDate,
    paid: t.kind === "income" ? true : date > localDateKey(now) ? false : t.paid,
    receiptUri: "",
    createdAt: now.toISOString(),
  };
}

/** Soma dos movimentos escolhidos: quanto sai, quanto entra e quanto dos que saem ainda falta pagar. */
export function selectionTotals(items: Pick<Transaction, "kind" | "amount" | "paid">[]) {
  let expense = 0, income = 0, pending = 0;
  for (const t of items) {
    if (t.kind === "expense") { expense += t.amount; if (!t.paid) pending += t.amount; } else income += t.amount;
  }
  const round = (n: number) => Math.round(n * 100) / 100;
  return { expense: round(expense), income: round(income), pending: round(pending), net: round(income - expense) };
}
