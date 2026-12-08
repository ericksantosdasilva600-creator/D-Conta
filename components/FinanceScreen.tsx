import { iconFor } from "@/lib/themes";
import { useLocalSearchParams } from "expo-router";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { Pressable, Text, TextInput, View, useWindowDimensions } from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { AppModal, Card, ChoiceChips, EmptyState, Header, OfflineBanner, Page, PrimaryButton, PriorityTag, SectionTitle, StorageBanner, Tag } from "@/components/app-ui";
import { TransactionForm } from "@/components/TransactionForm";
import { FinanceCharts } from "@/components/FinanceCharts";
import { BudgetPanel } from "@/components/BudgetPanel";
import { CreditCardPanel, DebtsPanel, GoalsPanel, ImportPanel, MonthSummaryPanel, RecurringBillsPanel } from "@/components/FinanceExtras";
import { TransactionDetail } from "@/components/TransactionDetail";
import { MonthPicker } from "@/components/MonthPicker";
import { BulkDateModal } from "@/components/BulkDateModal";
import { SimulationPanel } from "@/components/SimulationPanel";
import { SplitPanel } from "@/components/SplitPanel";
import { addMonths, changeTransactionDate, duplicateTransaction, monthKey, monthLabel, removeTransactionAndUnpay, splitInstallments, syncBillPaid, setTransactionPaid, selectionTotals, paidMessage, type DateChange } from "@/lib/finance-extra";
import { ACCOUNTS, accountLabel, useAppData, EXPENSE_CATEGORIES, INCOME_CATEGORIES, type AccountId, type FinanceScope, type Priority, type Transaction, type TransactionKind } from "@/lib/app-data";
import { toast } from "@/lib/toast";
import { C, PRIORITY_LABELS, SANS } from "@/lib/design";
import { daysUntil, displayDate, localDateKey, money } from "@/lib/format";
import { refreshLocalNotifications } from "@/lib/local-notifications";

type FilterKind = "all" | TransactionKind | "pending";
type DateWindow = "all" | "7" | "30";

export function FinanceScreen({ autoCreate = false }: { autoCreate?: boolean } = {}) {
  const { data, updateData, loading } = useAppData();
  const { width: screenWidth } = useWindowDimensions();
  const wideScreen = screenWidth >= 1024;
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Transaction | null>(null);
  const [deleting, setDeleting] = useState<Transaction | null>(null);
  const [query, setQuery] = useState("");
  const [filterKind, setFilterKind] = useState<FilterKind>("all");
  const [filterPriority, setFilterPriority] = useState<Priority | "all">("all");
  const [filterCategory, setFilterCategory] = useState("Todas categorias");
  const [dateWindow, setDateWindow] = useState<DateWindow>("all");
  const [sortPriority, setSortPriority] = useState(false);
  const [scope, setScope] = useState<FinanceScope>("personal");
  const sectionParam = useLocalSearchParams<{ section?: string }>().section;
  const [section, setSection] = useState("Movimentos");
  useEffect(() => { if (sectionParam && ["Movimentos", "Contas fixas", "Cartão", "Metas", "Dívidas", "Resumo do mês", "Simulação", "Dividir conta", "Importar"].includes(sectionParam)) setSection(sectionParam); }, [sectionParam]);
  const [accountFilter, setAccountFilter] = useState<AccountId | "all">("all");
  const [moreFilters, setMoreFilters] = useState(false);
  // Mês que está sendo visto e planejado. "Todos os meses" mostra tudo junto, como era antes.
  const [month, setMonth] = useState(() => monthKey());
  const [allMonths, setAllMonths] = useState(false);
  const [monthPickerOpen, setMonthPickerOpen] = useState(false);
  const [viewingId, setViewingId] = useState<string | null>(null);
  const [duplicating, setDuplicating] = useState<Transaction | null>(null);
  // Selecionar vários movimentos (soma, mudar data, duplicar) (ou copiar para outro mês) de todos de uma vez.
  const [selecting, setSelecting] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const [bulk, setBulk] = useState<"move" | "copy" | null>(null);
  const hasTrip = useMemo(() => data.transactions.some((item) => item.scope === "trip"), [data.transactions]);
  const previousAutoCreate = useRef(false);

  useEffect(() => {
    if (autoCreate && !previousAutoCreate.current) { setEditing(null); setFormOpen(true); }
    previousAutoCreate.current = autoCreate;
  }, [autoCreate]);
  const visibleTransactions = useMemo(() => data.transactions.filter((item) => item.scope === scope), [data.transactions, scope]);
  const expenseTotal = visibleTransactions.filter((item) => item.kind === "expense").reduce((sum, item) => sum + item.amount, 0);
  const incomeTotal = visibleTransactions.filter((item) => item.kind === "income").reduce((sum, item) => sum + item.amount, 0);
  const dueSoon = visibleTransactions.filter((item) => item.kind === "expense" && !item.paid && item.dueDate && ((daysUntil(item.dueDate) ?? 999) >= 0 && (daysUntil(item.dueDate) ?? 999) <= 7)).length;
  const balance = incomeTotal - expenseTotal;
  const monthTx = visibleTransactions.filter((item) => allMonths || item.date.startsWith(month));
  const monthIncome = monthTx.filter((item) => item.kind === "income").reduce((sum, item) => sum + item.amount, 0);
  const monthExpense = monthTx.filter((item) => item.kind === "expense").reduce((sum, item) => sum + item.amount, 0);
  const monthsWithData = useMemo(() => new Set(visibleTransactions.map((item) => item.date.slice(0, 7))), [visibleTransactions]);
  const periodLabel = allMonths ? "Todos os meses" : monthLabel(month);
  const advancedFilterCount = (filterPriority !== "all" ? 1 : 0) + (accountFilter !== "all" ? 1 : 0) + (allMonths && dateWindow !== "all" ? 1 : 0) + (filterCategory !== "Todas categorias" ? 1 : 0);
  const hasActiveFilters = Boolean(query.trim()) || filterKind !== "all" || advancedFilterCount > 0;
  const openNew = () => { setEditing(null); setDuplicating(null); setFormOpen(true); };
  const stepMonth = (delta: number) => { setAllMonths(false); setMonth((current) => addMonths(current, delta)); };
  const viewing = viewingId ? data.transactions.find((item) => item.id === viewingId) ?? null : null;
  const categoryOptions = useMemo(() => ["Todas categorias", ...new Set(visibleTransactions.map((item) => item.category))], [visibleTransactions]);
  const filtered = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase("pt-BR");
    const priorityRank = { high: 0, medium: 1, low: 2 };
    const cutoff = !allMonths || dateWindow === "all" ? "" : (() => { const date = new Date(); date.setDate(date.getDate() - Number(dateWindow)); return localDateKey(date); })();
    return visibleTransactions.filter((item) => {
      if (!allMonths && !item.date.startsWith(month)) return false;
      if (filterKind === "expense" && item.kind !== "expense") return false;
      if (filterKind === "income" && item.kind !== "income") return false;
      if (filterKind === "pending" && (item.kind !== "expense" || item.paid)) return false;
      if (filterPriority !== "all" && item.priority !== filterPriority) return false;
      if (filterCategory !== "Todas categorias" && item.category !== filterCategory) return false;
      if (accountFilter !== "all" && (item.account ?? "main") !== accountFilter) return false;
      if (cutoff && item.date < cutoff) return false;
      if (normalizedQuery && !`${item.merchant} ${item.place ?? ""} ${item.category} ${item.notes}`.toLocaleLowerCase("pt-BR").includes(normalizedQuery)) return false;
      return true;
    }).sort((a, b) => sortPriority ? priorityRank[a.priority] - priorityRank[b.priority] || b.date.localeCompare(a.date) : b.date.localeCompare(a.date));
  }, [visibleTransactions, filterKind, filterPriority, filterCategory, dateWindow, query, sortPriority, accountFilter, allMonths, month]);

  const showToast = (message: string) => {
    toast(message);
  };

  const saveTransaction = (transaction: Transaction, categoryToAdd?: { kind: TransactionKind; name: string }, installments = 1) => {
    const isNew = !data.transactions.some((item) => item.id === transaction.id);
    const created = isNew && installments > 1 ? splitInstallments(transaction, installments, data.creditCard) : [transaction];
    const existingCustom = categoryToAdd?.kind === "expense" ? data.customExpenseCategories : data.customIncomeCategories;
    const builtins = categoryToAdd?.kind === "expense" ? EXPENSE_CATEGORIES : INCOME_CATEGORIES;
    // Compara também com as categorias que já vêm no app: "Mercado" não vira uma personalizada repetida.
    const duplicate = Boolean(categoryToAdd && [...builtins, ...existingCustom].some((item) => item.toLocaleLowerCase("pt-BR") === categoryToAdd.name.toLocaleLowerCase("pt-BR")));
    const previous = data.transactions.find((item) => item.id === transaction.id);
    let updated: typeof data = {
      ...data,
      transactions: [...created, ...data.transactions.filter((item) => item.id !== transaction.id)],
      customExpenseCategories: categoryToAdd?.kind === "expense" && !duplicate ? [...data.customExpenseCategories, categoryToAdd.name] : data.customExpenseCategories,
      customIncomeCategories: categoryToAdd?.kind === "income" && !duplicate ? [...data.customIncomeCategories, categoryToAdd.name] : data.customIncomeCategories,
    };
    // Editar o pagamento de uma conta fixa (pago/pendente ou outro mês) atualiza o "Paga" da conta.
    updated = syncBillPaid(updated, previous?.recurringBillId, previous?.dueDate?.slice(0, 7));
    updated = syncBillPaid(updated, transaction.recurringBillId, transaction.dueDate?.slice(0, 7));
    updateData(() => updated);
    void refreshLocalNotifications(updated);
    setEditing(null);
    setDuplicating(null);
    // Salvou em outro mês (ex.: uma cópia para o mês que vem)? Vai para esse mês, para a pessoa ver onde ficou.
    const savedMonth = transaction.date.slice(0, 7);
    const jump = created.length === 1 && !allMonths && transaction.scope === scope && savedMonth !== month;
    if (jump) setMonth(savedMonth);
    showToast(created.length > 1 ? `Compra dividida em ${created.length} parcelas.` : jump ? `Movimento salvo em ${monthLabel(savedMonth)}.` : "Movimento salvo.");
  };

  const removeTransaction = () => {
    if (!deleting) return;
    const updated = removeTransactionAndUnpay(data, deleting.id);
    updateData(() => updated);
    void refreshLocalNotifications(updated);
    setDeleting(null);
    showToast("Movimento removido.");
  };

  // Só conta o que está na lista agora: se a pessoa mudou o mês ou o filtro, o que sumiu da tela não entra.
  const selectedItems = filtered.filter((item) => selected.includes(item.id));
  const toggleSelected = (id: string) => setSelected((current) => current.includes(id) ? current.filter((x) => x !== id) : [...current, id]);
  const stopSelecting = () => { setSelecting(false); setSelected([]); setBulk(null); };
  const totals = selectionTotals(selectedItems);
  const allListedSelected = filtered.length > 0 && selectedItems.length === filtered.length;

  const applyBulk = (change: DateChange) => {
    if (!bulk || !selectedItems.length) return;
    const ids = new Set(selectedItems.map((item) => item.id));
    let updated: typeof data;
    let targetMonth = month;
    if (bulk === "move") {
      const transactions = data.transactions.map((item) => ids.has(item.id) ? { ...item, ...changeTransactionDate(item, change) } : item);
      updated = { ...data, transactions };
      // Conta fixa: o "Paga" depende do mês do vencimento, então confere o mês de antes e o de depois.
      selectedItems.forEach((before) => {
        const after = transactions.find((item) => item.id === before.id);
        updated = syncBillPaid(updated, before.recurringBillId, before.dueDate?.slice(0, 7));
        updated = syncBillPaid(updated, after?.recurringBillId, after?.dueDate?.slice(0, 7));
      });
      targetMonth = (transactions.find((item) => item.id === selectedItems[0].id)?.date ?? "").slice(0, 7) || month;
    } else {
      const copyMonth = change.kind === "month" ? change.month : month;
      const copies = selectedItems.map((item) => duplicateTransaction(item, copyMonth));
      updated = { ...data, transactions: [...copies, ...data.transactions] };
      targetMonth = copyMonth;
    }
    updateData(() => updated);
    void refreshLocalNotifications(updated);
    const count = selectedItems.length;
    if (!allMonths) setMonth(targetMonth);
    stopSelecting();
    showToast(bulk === "move" ? `${count} ${count === 1 ? "movimento mudou" : "movimentos mudaram"} de data.` : `${count} ${count === 1 ? "movimento duplicado" : "movimentos duplicados"} em ${monthLabel(targetMonth)}.`);
  };

  const togglePaid = (transaction: Transaction) => {
    const nextPaid = !transaction.paid;
    // Pagamento de conta fixa: pendente tira o "Paga" da conta naquele mês, pago coloca de volta.
    const updated = setTransactionPaid(data, transaction.id, nextPaid);
    updateData(() => updated);
    void refreshLocalNotifications(updated);
    const name = transaction.merchant || "Despesa";
    toast(nextPaid ? paidMessage(name, transaction.amount, data.currency) : `${name} voltou para pendente.`, "check-circle", 7000, {
      label: "Desfazer",
      onPress: () => { updateData((c) => setTransactionPaid(c, transaction.id, !nextPaid)); void refreshLocalNotifications(setTransactionPaid(updated, transaction.id, !nextPaid)); },
    });
  };

  return (
    <View style={{ flex: 1 }}>
    <Page>
      <Header eyebrow={scope === "personal" ? "DÁ CONTA · FINANÇAS PESSOAIS" : "DÁ CONTA · DESPESAS DE VIAGEM"} title={scope === "personal" ? "Financeiro" : "Finanças da viagem."} subtitle={scope === "personal" ? "Receitas, despesas e orçamentos do dia a dia." : `${data.tripName} · recibos, movimentos e vencimentos.`} />
      <OfflineBanner />
      <StorageBanner />
      <ChoiceChips values={["Movimentos", "Contas fixas", "Cartão", "Metas", "Dívidas", "Resumo do mês", "Simulação", "Dividir conta", "Importar"]} selected={section} onSelect={setSection} />
      {section === "Contas fixas" ? <RecurringBillsPanel onToast={showToast} /> : null}
      {section === "Cartão" ? <CreditCardPanel /> : null}
      {section === "Metas" ? <GoalsPanel onToast={showToast} /> : null}
      {section === "Dívidas" ? <DebtsPanel onToast={showToast} /> : null}
      {section === "Resumo do mês" ? <MonthSummaryPanel /> : null}
      {section === "Simulação" ? <SimulationPanel onToast={showToast} /> : null}
      {section === "Dividir conta" ? <SplitPanel /> : null}
      {section === "Importar" ? <ImportPanel onToast={showToast} /> : null}
      {section === "Movimentos" ? <>
      {hasTrip ? <ChoiceChips values={["Pessoal", "Viagem"]} selected={scope === "personal" ? "Pessoal" : "Viagem"} onSelect={(value) => { setScope(value === "Viagem" ? "trip" : "personal"); setFilterCategory("Todas categorias"); }} /> : null}
      {!loading && !visibleTransactions.length ? <Card style={{ gap: 14, alignItems: "center", paddingVertical: 28 }}>
        <View style={emptyIcon}><MaterialCommunityIcons name="cash-plus" size={30} color={C.greenDark} /></View>
        <Text accessibilityRole="header" style={emptyTitle}>{scope === "trip" ? "Ainda sem movimentos de viagem" : "Registre seu primeiro gasto"}</Text>
        <Text style={[mutedText, { textAlign: "center", maxWidth: 380 }]}>Pode ser o café de hoje ou o seu salário. Depois disso aparecem o saldo do mês, os gráficos por categoria e os orçamentos.</Text>
        <PrimaryButton title="Registrar primeiro gasto" onPress={openNew} icon="plus" />
        <Text style={[mutedText, { fontSize: 12, textAlign: "center" }]}>Dica: na tela Hoje dá para escrever “gastei 45 no mercado”.</Text>
      </Card> : <>
      <Card style={{ backgroundColor: C.greenDeep, borderColor: C.greenDeep, padding: 19, gap: 14 }}>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}><Text style={balanceLabel}>{scope === "personal" ? (allMonths ? "RESUMO DE TODOS OS MESES" : "RESUMO DO MÊS") : "SALDO DA VIAGEM"}</Text><MaterialCommunityIcons name={scope === "personal" ? "wallet-outline" : "map-marker-path"} size={19} color="rgba(255,255,255,0.78)" /></View>
        {scope === "personal" ? <>
          {/* Escolher o mês: setas para o mês anterior e o próximo; tocar no nome abre os 12 meses do ano. */}
          <View style={monthBar}>
            <Pressable onPress={() => stepMonth(-1)} accessibilityRole="button" accessibilityLabel="Mês anterior" hitSlop={8} style={monthArrow}><MaterialCommunityIcons name="chevron-left" size={22} color="#FFFFFF" /></Pressable>
            <Pressable onPress={() => setMonthPickerOpen(true)} accessibilityRole="button" accessibilityLabel={`${periodLabel}. Toque para escolher outro mês.`} style={monthPill}>
              <Text numberOfLines={1} style={monthNameText}>{periodLabel}</Text>
              <MaterialCommunityIcons name="chevron-down" size={18} color="rgba(255,255,255,0.85)" />
            </Pressable>
            <Pressable onPress={() => stepMonth(1)} accessibilityRole="button" accessibilityLabel="Próximo mês" hitSlop={8} style={monthArrow}><MaterialCommunityIcons name="chevron-right" size={22} color="#FFFFFF" /></Pressable>
          </View>
          <Text accessibilityLabel={`Saldo de ${periodLabel.toLocaleLowerCase("pt-BR")}: ${money(monthIncome - monthExpense, data.currency)}`} style={balanceValue}>{monthTx.length ? money(monthIncome - monthExpense, data.currency) : "Sem movimentos"}</Text>
          <View style={{ height: 1, backgroundColor: "rgba(255,255,255,0.18)" }} />
          <View style={{ flexDirection: "row", gap: 10 }}>
            <View style={metricBox}><View style={{ flexDirection: "row", gap: 5, alignItems: "center" }}><MaterialCommunityIcons name="arrow-down-left" size={15} color="#8FE3B7" /><Text style={metricLabel}>{allMonths ? "Entrou" : "Entrou no mês"}</Text></View><Text style={metricValue}>{money(monthIncome, data.currency)}</Text></View>
            <View style={metricBox}><View style={{ flexDirection: "row", gap: 5, alignItems: "center" }}><MaterialCommunityIcons name="arrow-up-right" size={15} color="#FFB4A8" /><Text style={metricLabel}>{allMonths ? "Saiu" : "Saiu no mês"}</Text></View><Text style={metricValue}>{money(monthExpense, data.currency)}</Text></View>
          </View>
          {allMonths ? null : <Text style={[metricLabel, { opacity: 0.85 }]}>Saldo de todos os meses: {money(balance, data.currency)}</Text>}
        </> : <>
          <Text accessibilityLabel={`Saldo da viagem: ${money(balance, data.currency)}`} style={balanceValue}>{money(balance, data.currency)}</Text>
          <View style={{ height: 1, backgroundColor: "rgba(255,255,255,0.18)" }} />
          <View style={{ flexDirection: "row", gap: 10 }}>
            <View style={metricBox}><Text style={metricLabel}>Receitas</Text><Text style={metricValue}>{money(incomeTotal, data.currency)}</Text></View>
            <View style={metricBox}><Text style={metricLabel}>Despesas</Text><Text style={metricValue}>{money(expenseTotal, data.currency)}</Text></View>
          </View>
        </>}
      </Card>
      {dueSoon > 0 ? <Pressable onPress={() => { setAllMonths(true); setFilterKind("pending"); }} accessibilityRole="button" style={dueBanner}><MaterialCommunityIcons name="calendar-alert" size={19} color={C.danger} /><Text style={{ flex: 1, color: C.danger, fontFamily: SANS, fontSize: 13, fontWeight: "700" }}>{dueSoon} {dueSoon === 1 ? "despesa pendente vence" : "despesas pendentes vencem"} nos próximos 7 dias</Text><MaterialCommunityIcons name="chevron-right" size={18} color={C.danger} /></Pressable> : null}
      <PrimaryButton title="Novo movimento" tone="sun" onPress={openNew} icon="plus" />
      <View style={{ gap: 12 }}>
        <SectionTitle title="Movimentos" action={sortPriority ? "Mais recentes" : "Por prioridade"} onAction={() => setSortPriority((value) => !value)} />
        <View style={searchBox}><MaterialCommunityIcons name="magnify" size={19} color={C.muted} /><TextInput value={query} onChangeText={setQuery} placeholder="Pesquisar local, categoria…" placeholderTextColor={C.muted} accessibilityLabel="Pesquisar movimentos financeiros" style={searchInput} returnKeyType="search" />{query ? <Pressable accessibilityRole="button" accessibilityLabel="Limpar pesquisa" onPress={() => setQuery("")}><MaterialCommunityIcons name="close-circle" size={18} color={C.muted} /></Pressable> : <View style={{ width: 18 }} />}</View>
        <View style={{ gap: 9 }}>
          <ChoiceChips values={["Tudo", "Despesas", "Receitas", "Pendentes"]} selected={filterKind === "all" ? "Tudo" : filterKind === "expense" ? "Despesas" : filterKind === "income" ? "Receitas" : "Pendentes"} onSelect={(value) => setFilterKind(value === "Despesas" ? "expense" : value === "Receitas" ? "income" : value === "Pendentes" ? "pending" : "all")} />
          <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
            <Pressable onPress={() => setMoreFilters((v) => !v)} accessibilityRole="button" accessibilityState={{ expanded: moreFilters }} style={moreFiltersBtn}>
              <MaterialCommunityIcons name="tune-variant" size={17} color={C.greenDark} />
              <Text style={{ color: C.greenDark, fontFamily: SANS, fontSize: 13, fontWeight: "700" }}>{moreFilters ? "Esconder filtros" : `Mais filtros${advancedFilterCount ? ` (${advancedFilterCount} ativos)` : ""}`}</Text>
              <MaterialCommunityIcons name={moreFilters ? "chevron-up" : "chevron-down"} size={17} color={C.greenDark} />
            </Pressable>
            {filtered.length ? <Pressable onPress={() => (selecting ? stopSelecting() : setSelecting(true))} accessibilityRole="button" accessibilityState={{ selected: selecting }} accessibilityLabel={selecting ? "Sair da seleção" : "Selecionar vários movimentos (soma, mudar data, duplicar)"} style={[moreFiltersBtn, selecting ? { backgroundColor: C.blueText } : null]}>
              <MaterialCommunityIcons name={selecting ? "close" : "checkbox-multiple-marked-outline"} size={17} color={selecting ? "#FFFFFF" : C.greenDark} />
              <Text style={{ color: selecting ? "#FFFFFF" : C.greenDark, fontFamily: SANS, fontSize: 13, fontWeight: "700" }}>{selecting ? "Sair da seleção" : "Selecionar"}</Text>
            </Pressable> : null}
          </View>
          {moreFilters ? <>
            {allMonths ? <ChoiceChips values={["Qualquer data", "7 dias", "30 dias"]} selected={dateWindow === "all" ? "Qualquer data" : `${dateWindow} dias`} onSelect={(value) => setDateWindow(value === "7 dias" ? "7" : value === "30 dias" ? "30" : "all")} /> : null}
            {categoryOptions.length > 1 ? <ChoiceChips values={categoryOptions} selected={filterCategory} onSelect={setFilterCategory} /> : null}
            <ChoiceChips values={["Todas as contas", ...ACCOUNTS.map((a) => a.label)]} selected={accountFilter === "all" ? "Todas as contas" : accountLabel(accountFilter)} onSelect={(value) => setAccountFilter(ACCOUNTS.find((a) => a.label === value)?.id ?? "all")} />
            <ChoiceChips values={["Todas prioridades", "Alta", "Média", "Baixa"]} selected={filterPriority === "all" ? "Todas prioridades" : PRIORITY_LABELS[filterPriority]} onSelect={(value) => setFilterPriority(value === "Alta" ? "high" : value === "Média" ? "medium" : value === "Baixa" ? "low" : "all")} />
          </> : null}
        </View>
        {loading ? <View style={{ padding: 28, alignItems: "center" }}><Text style={mutedText}>Carregando seus movimentos…</Text></View> : filtered.length ? <View style={{ gap: 10 }}>{filtered.map((item) => <TransactionRow key={item.id} transaction={item} currency={data.currency} selecting={selecting} selected={selected.includes(item.id)} onPress={() => selecting ? toggleSelected(item.id) : setViewingId(item.id)} onTogglePaid={() => togglePaid(item)} />)}</View> : <Card><EmptyState icon="receipt-text-outline" title={hasActiveFilters ? "Nada encontrado" : "Mês sem movimentos"} description={hasActiveFilters ? "Experimente mudar a pesquisa ou os filtros." : "Registre um movimento ou duplique um de outro mês: toque nele e depois nos 3 pontinhos."} action={hasActiveFilters ? undefined : <PrimaryButton title="Novo movimento" icon="plus" onPress={openNew} />} /></Card>}
      </View>
      <View style={{ gap: 12 }}><SectionTitle title={scope === "personal" ? "Visão financeira" : "Visão da viagem"} /><FinanceCharts transactions={visibleTransactions} currency={data.currency} /></View>
      <BudgetPanel scope={scope} transactions={visibleTransactions} currency={data.currency} month={allMonths ? monthKey() : month} />
      </>}
      </> : null}
      {formOpen ? <TransactionForm visible initial={editing} duplicateOf={editing ? null : duplicating} defaultScope={scope} onClose={() => { setFormOpen(false); setDuplicating(null); }} onSave={saveTransaction} /> : null}
      {monthPickerOpen ? <MonthPicker visible value={month} allMonths={allMonths} monthsWithData={monthsWithData} onClose={() => setMonthPickerOpen(false)} onPick={(picked) => { setAllMonths(false); setMonth(picked); setMonthPickerOpen(false); }} onPickAll={() => { setAllMonths(true); setMonthPickerOpen(false); }} /> : null}
      {viewing ? <TransactionDetail transaction={viewing} currency={data.currency} onClose={() => setViewingId(null)}
        onEdit={() => { setViewingId(null); setDuplicating(null); setEditing(viewing); setFormOpen(true); }}
        onDuplicate={() => { setViewingId(null); setEditing(null); setDuplicating(duplicateTransaction(viewing, addMonths(viewing.date.slice(0, 7), 1))); setFormOpen(true); }}
        onDelete={() => { setViewingId(null); setDeleting(viewing); }}
        onTogglePaid={() => togglePaid(viewing)} /> : null}
      <AppModal visible={Boolean(deleting)} title="Remover movimento?" subtitle="Esta ação não pode ser desfeita." onClose={() => setDeleting(null)} footer={<View style={{ gap: 9 }}><PrimaryButton title="Manter movimento" tone="light" onPress={() => setDeleting(null)} /><PrimaryButton title="Remover" tone="ink" onPress={removeTransaction} icon="delete-outline" /></View>}>
        <Text style={{ color: C.muted, fontFamily: SANS, fontSize: 14, lineHeight: 21 }}>{deleting?.merchant} · {deleting ? money(deleting.amount, data.currency) : ""}</Text>
      </AppModal>
      {bulk ? <BulkDateModal purpose={bulk} items={selectedItems} defaultMonth={addMonths(month, 1)} onApply={applyBulk} onClose={() => setBulk(null)} /> : null}
    </Page>
    {/* Barra de ações da seleção: no pé da tela, centralizada. No celular deixa folga à direita para o botão +;
        no computador sobe um pouco para não ficar por cima do aviso "Salvo neste aparelho". */}
    {selecting ? <View pointerEvents="box-none" style={{ position: "absolute", left: 0, right: 0, bottom: wideScreen ? 76 : 12, alignItems: "center", paddingLeft: 14, paddingRight: wideScreen ? 14 : 84 }}>
    <View style={[selectBar, { position: "relative", left: undefined, right: undefined, bottom: undefined, width: "100%", maxWidth: 880 }]} accessibilityRole="toolbar" accessibilityLabel="Ações para os movimentos escolhidos">
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
        <Text accessibilityLiveRegion="polite" style={selectCount}>{selectedItems.length === 0 ? "Toque nos movimentos" : `${selectedItems.length} ${selectedItems.length === 1 ? "escolhido" : "escolhidos"}`}</Text>
        <Pressable onPress={() => setSelected(allListedSelected ? [] : filtered.map((item) => item.id))} accessibilityRole="button" style={selectLink}><Text style={selectLinkText}>{allListedSelected ? "Limpar" : "Escolher todos"}</Text></Pressable>
      </View>
      {selectedItems.length ? <View accessibilityLiveRegion="polite" style={{ gap: 2 }}>
        {totals.expense > 0 ? <Text style={selectSum}>Despesas: {money(totals.expense, data.currency)}{totals.pending > 0 && totals.pending !== totals.expense ? ` · ainda a pagar ${money(totals.pending, data.currency)}` : ""}</Text> : null}
        {totals.income > 0 ? <Text style={selectSum}>Receitas: {money(totals.income, data.currency)}</Text> : null}
        {totals.income > 0 && totals.expense > 0 ? <Text style={selectSum}>Diferença: {money(totals.net, data.currency)}</Text> : null}
      </View> : null}
      <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
        <Pressable onPress={() => setBulk("move")} disabled={!selectedItems.length} accessibilityRole="button" style={[selectBtn, { backgroundColor: C.green, opacity: selectedItems.length ? 1 : 0.45 }]}><MaterialCommunityIcons name="calendar-edit" size={17} color="#FFFFFF" /><Text style={[selectBtnText, { color: "#FFFFFF" }]}>Mudar data</Text></Pressable>
        <Pressable onPress={() => setBulk("copy")} disabled={!selectedItems.length} accessibilityRole="button" style={[selectBtn, { backgroundColor: C.greenSoft, opacity: selectedItems.length ? 1 : 0.45 }]}><MaterialCommunityIcons name="content-copy" size={17} color={C.greenDark} /><Text style={[selectBtnText, { color: C.greenDark }]}>Duplicar</Text></Pressable>
        <Pressable onPress={stopSelecting} accessibilityRole="button" style={selectBtn}><Text style={[selectBtnText, { color: C.muted }]}>Cancelar</Text></Pressable>
      </View>
    </View>
    </View> : null}
    </View>
  );
}

function TransactionRow({ transaction, currency, onPress, onTogglePaid, selecting = false, selected = false }: { transaction: Transaction; currency: string; onPress: () => void; onTogglePaid: () => void; selecting?: boolean; selected?: boolean }) {
  const countdown = transaction.kind === "expense" && !transaction.paid ? daysUntil(transaction.dueDate) : null;
  const dueLabel = countdown === null ? "" : countdown < 0 ? `Atrasada há ${Math.abs(countdown)} d` : countdown === 0 ? "Vence hoje" : countdown === 1 ? "Vence amanhã" : `Vence em ${countdown} d`;
  const dueTone = countdown !== null && countdown <= 2 ? "coral" : "amber";
  return (
    <Pressable onPress={onPress} accessibilityRole={selecting ? "checkbox" : "button"} accessibilityState={selecting ? { checked: selected } : undefined} accessibilityLabel={`${transaction.kind === "expense" ? "Despesa" : "Receita"} ${transaction.merchant}, ${money(transaction.amount, currency)}, categoria ${transaction.category}${transaction.place ? `, em ${transaction.place}` : ""}. ${selecting ? (selected ? "Escolhido. Toque para tirar." : "Toque para escolher.") : "Toque para ver os detalhes."}`} style={({ pressed }) => [rowCard, selected ? { borderColor: C.blue, backgroundColor: C.blueSoft, borderWidth: 2 } : null, { opacity: pressed ? 0.82 : 1 }]}>
      <View style={rowTop}>
        {selecting ? <MaterialCommunityIcons name={selected ? "checkbox-marked" : "checkbox-blank-outline"} size={24} color={selected ? C.blueText : C.muted} /> : null}
        <View style={[rowIcon, { backgroundColor: transaction.kind === "expense" ? C.dangerSoft : C.greenSoft }]}><MaterialCommunityIcons name={iconFor(transaction.icon, `${transaction.merchant} ${transaction.category}`, transaction.kind === "expense" ? "arrow-top-right" : "arrow-bottom-left") as "arrow-top-right"} size={19} color={transaction.kind === "expense" ? C.danger : C.green} /></View>
        <View style={{ flex: 1, gap: 3, minWidth: 0 }}><Text numberOfLines={1} style={merchantStyle}>{transaction.merchant}</Text><Text numberOfLines={2} style={rowMeta}>{[transaction.place, transaction.category, displayDate(transaction.date)].filter(Boolean).join(" · ")}</Text></View>
        <View style={{ alignItems: "flex-end", gap: 5 }}><Text style={[amountNumber, { color: transaction.kind === "expense" ? C.danger : C.successDark }]}>{transaction.kind === "expense" ? "−" : "+"}{money(transaction.amount, currency)}</Text><PriorityTag priority={transaction.priority} /></View>
      </View>
      <View style={rowBottom}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6, flexWrap: "wrap", flex: 1 }}>
          <Tag label={transaction.kind === "expense" ? transaction.paid ? "Pago" : "Pendente" : "Recebido"} tone={transaction.kind === "expense" && !transaction.paid ? "amber" : transaction.kind === "expense" ? "muted" : "green"} />
          {dueLabel ? <Tag label={dueLabel} tone={dueTone} icon="calendar-clock" /> : null}
          {transaction.account && transaction.account !== "main" ? <Tag label={accountLabel(transaction.account)} tone="blue" icon={ACCOUNTS.find((a) => a.id === transaction.account)?.icon as never} /> : null}
          {transaction.installment ? <Tag label={`Parcela ${transaction.installment}`} tone="muted" /> : null}
          {transaction.receiptUri ? <Tag label="Recibo" tone="blue" icon="receipt" /> : null}
        </View>
        {transaction.kind === "expense" && !selecting ? <Pressable onPress={(event) => { event.stopPropagation(); onTogglePaid(); }} accessibilityRole="button" accessibilityLabel={`${transaction.paid ? "Marcar como pendente" : "Marcar como paga"}: ${transaction.merchant || "despesa"}`} style={paidAction}><MaterialCommunityIcons name={transaction.paid ? "checkbox-marked-circle-outline" : "circle-outline"} size={17} color={C.green} /><Text style={{ color: C.greenDark, fontFamily: SANS, fontSize: 11, fontWeight: "700" }}>{transaction.paid ? "Paga" : "Marcar paga"}</Text></Pressable> : null}
        {selecting ? null : <MaterialCommunityIcons name="chevron-right" size={20} color={C.muted} style={{ marginLeft: 2 }} />}
      </View>
      {transaction.notes ? <Text numberOfLines={2} style={{ color: C.muted, fontFamily: SANS, fontSize: 12, lineHeight: 18 }}>{transaction.notes}</Text> : null}
    </Pressable>
  );
}

const balanceLabel = { color: "rgba(255,255,255,0.78)", fontFamily: SANS, fontSize: 11, fontWeight: "800" as const, letterSpacing: 1.2 };
const balanceValue = { color: "#FFFFFF", fontFamily: SANS, fontSize: 33, fontWeight: "700" as const, letterSpacing: -0.8 };
const metricBox = { flex: 1, backgroundColor: "rgba(255,255,255,0.08)", borderRadius: 14, paddingHorizontal: 11, paddingVertical: 10, gap: 7 };
const metricLabel = { color: "rgba(255,255,255,0.8)", fontFamily: SANS, fontSize: 11, fontWeight: "600" as const };
const metricValue = { color: "#FFFFFF", fontFamily: SANS, fontSize: 14, fontWeight: "700" as const };
const dueBanner = { flexDirection: "row" as const, alignItems: "center" as const, gap: 10, backgroundColor: C.dangerSoft, paddingHorizontal: 14, paddingVertical: 13, borderRadius: 15 };
const searchBox = { flexDirection: "row" as const, alignItems: "center" as const, gap: 8, minHeight: 47, backgroundColor: C.surface, borderWidth: 1, borderColor: C.line, borderRadius: 14, paddingHorizontal: 13 };
const searchInput = { flex: 1, paddingVertical: 10, color: C.ink, fontFamily: SANS, fontSize: 14 };
const mutedText = { color: C.muted, fontFamily: SANS, fontSize: 13 };
const rowCard = { backgroundColor: C.surface, padding: 14, borderRadius: 18, borderWidth: 1, borderColor: C.line, gap: 12 };
const rowTop = { flexDirection: "row" as const, alignItems: "center" as const, gap: 10 };
const rowIcon = { width: 38, height: 38, borderRadius: 14, alignItems: "center" as const, justifyContent: "center" as const };
const merchantStyle = { color: C.ink, fontFamily: SANS, fontWeight: "700" as const, fontSize: 14 };
const rowMeta = { color: C.muted, fontFamily: SANS, fontSize: 11 };
const amountNumber = { fontFamily: SANS, fontSize: 13, fontWeight: "700" as const };
const rowBottom = { flexDirection: "row" as const, alignItems: "center" as const, gap: 8, justifyContent: "space-between" as const };
const paidAction = { flexDirection: "row" as const, alignItems: "center" as const, gap: 5, paddingVertical: 6, paddingLeft: 6 };
const emptyIcon = { width: 62, height: 62, borderRadius: 22, backgroundColor: C.greenSoft, alignItems: "center" as const, justifyContent: "center" as const };
const emptyTitle = { color: C.ink, fontFamily: SANS, fontSize: 19, fontWeight: "800" as const, textAlign: "center" as const };
const moreFiltersBtn = { alignSelf: "flex-start" as const, flexDirection: "row" as const, alignItems: "center" as const, gap: 6, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 12, backgroundColor: C.greenSoft };
const monthBar = { flexDirection: "row" as const, alignItems: "center" as const, gap: 6 };
const monthArrow = { width: 40, height: 42, borderRadius: 14, backgroundColor: "rgba(255,255,255,0.14)", alignItems: "center" as const, justifyContent: "center" as const };
const monthPill = { flex: 1, minHeight: 42, flexDirection: "row" as const, alignItems: "center" as const, justifyContent: "center" as const, gap: 6, paddingHorizontal: 8, borderRadius: 14, backgroundColor: "rgba(255,255,255,0.14)" };
const monthNameText = { color: "#FFFFFF", fontFamily: SANS, fontSize: 15, fontWeight: "800" as const, flexShrink: 1 };
const selectBar = { position: "absolute" as const, left: 14, right: 84, bottom: 12, backgroundColor: C.surface, borderRadius: 18, borderWidth: 1, borderColor: C.line, padding: 12, gap: 10, shadowColor: "#000", shadowOpacity: 0.14, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 8 };
const selectSum = { color: C.ink, fontFamily: SANS, fontSize: 14, fontWeight: "700" as const };
const selectCount = { color: C.ink, fontFamily: SANS, fontSize: 14, fontWeight: "800" as const, flexShrink: 1 };
const selectLink = { paddingVertical: 4, paddingHorizontal: 4 };
const selectLinkText = { color: C.blueText, fontFamily: SANS, fontSize: 13, fontWeight: "800" as const };
const selectBtn = { minHeight: 42, flexDirection: "row" as const, alignItems: "center" as const, justifyContent: "center" as const, gap: 6, paddingHorizontal: 14, borderRadius: 13 };
const selectBtnText = { fontFamily: SANS, fontSize: 14, fontWeight: "800" as const };
