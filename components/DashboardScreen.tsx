import { habitStreak } from "@/lib/habit-streak";
import React, { useState } from "react";
import { Pressable, Text, View, useWindowDimensions } from "react-native";
import { router } from "expo-router";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { AppModal, Card, Header, IconButton, OfflineBanner, Page, PrimaryButton, SectionTitle, StorageBanner } from "@/components/app-ui";
import { useAppData, type RecurringBill } from "@/lib/app-data";
import { PhraseCapture, QuickAddModal } from "@/components/QuickAdd";
import { OverdueBanner, SecondBrainModal } from "@/components/SecondBrain";
import { greeting, tipFor } from "@/lib/brand";
import { useOptionalSupabaseSync } from "@/lib/supabase-sync";
import { hasDemoData, removeDemoData } from "@/lib/demo-data";
import { addMonths, billStatus, cardInvoices, markTransactionPaid, paidMessage, payBill, payBillUndoable, setTransactionPaid, shownAsBill } from "@/lib/finance-extra";
import { C, SANS } from "@/lib/design";
import { createId, daysUntil, displayDate, localDateKey, money } from "@/lib/format";
import { toast } from "@/lib/toast";
import { useNow } from "@/lib/web-effects";
import { dayLabel } from "@/lib/today";
import { AnimatedProgress, Pop } from "@/components/motion";

const readFlag = (key: string) => { try { return localStorage.getItem(key); } catch { return null; } };
const writeFlag = (key: string, value: string) => { try { localStorage.setItem(key, value); } catch { /* sem armazenamento */ } };
function tipAction(tip: string): { label: string; path: "/tasks" | "/finance" | "/habits" | "/notes" } | null {
  const t = tip.toLowerCase();
  if (/hábito|habito|água|agua|treino|academia|sono|leitura|páginas|paginas/.test(t)) return { label: "Abrir Hábitos", path: "/habits" };
  if (/prova|estud|trabalho/.test(t)) return { label: "Abrir Estudos", path: "/tasks" };
  if (/gasto|dinheiro|conta|dívida|divida|reserva|cartão|cartao|meta|salário|salario/.test(t)) return { label: "Abrir Finanças", path: "/finance" };
  if (/hábito|habito|água|agua|treino|academia|sono|saúde|saude/.test(t)) return { label: "Abrir Hábitos", path: "/habits" };
  if (/ideia|nota|anot/.test(t)) return { label: "Abrir Anotações", path: "/notes" };
  return null;
}
type CaptureTarget = "notes" | "finance" | "habit" | "health" | "tasks";

export function DashboardScreen() {
  const { width } = useWindowDimensions();
  const widePillars = width >= 720;
  const { data, loading, updateData } = useAppData();
  const [captureOpen, setCaptureOpen] = useState(false);
  const [quickOpen, setQuickOpen] = useState(false);
  const [brainOpen, setBrainOpen] = useState(false);
  const showToast = (message: string) => toast(message);
  const [firstStepsHidden, setFirstStepsHidden] = useState(() => readFlag("nyvo.first-steps") === "hidden");
  const cloud = useOptionalSupabaseSync();
  // Depois do primeiro "Agora não" o aviso não volta mais aqui; a conta continua em Configurações.
  const [accountNudgeHidden, setAccountNudgeHidden] = useState(() => readFlag("nyvo.account-nudge") !== null);
  const recordCount = data.transactions.length + data.tasks.length + data.notes.length + data.healthLogs.length + Object.values(data.completedByDate).reduce((n, l) => n + l.length, 0);
  const showAccountNudge = !accountNudgeHidden && cloud !== null && !cloud.session && cloud.status === "signed_out" && recordCount >= 3;
  const now = useNow();
  const today = localDateKey(now);
  const month = today.slice(0, 7);
  const personalThisMonth = data.transactions.filter((item) => item.scope === "personal" && item.date.startsWith(month));
  const monthlyBalance = personalThisMonth.reduce((sum, item) => sum + (item.kind === "income" ? item.amount : -item.amount), 0);
  const monthIncome = personalThisMonth.filter((item) => item.kind === "income").reduce((sum, item) => sum + item.amount, 0);
  const monthExpense = personalThisMonth.filter((item) => item.kind === "expense").reduce((sum, item) => sum + item.amount, 0);
  const weekday = new Date(`${today}T12:00:00`).getDay();
  const plannedHabits = data.habits.filter((habit) => !habit.archived && habit.weekdays.includes(weekday));
  const completed = data.completedByDate[today] ?? [];
  const openTasks = data.tasks.filter((task) => task.status !== "done");
  const tasksDue = openTasks.filter((task) => task.dueDate && task.dueDate <= today).length;
  const rawDateLabel = dayLabel(now);
  const dueItems = (() => {
    const items: { key: string; title: string; detail: string; days: number; amount: number; onPay?: () => void }[] = [];
    // Pagar mostra o que aconteceu com o saldo e deixa desfazer por alguns segundos.
    const payWithUndo = (bill: RecurringBill, month: string) => {
      const newId = createId();
      const result = payBillUndoable(data, bill, month, newId);
      if (!result) return;
      updateData((c) => payBill(c, bill, month, newId));
      toast(result.message, "check-circle", 7000, { label: "Desfazer", onPress: () => updateData((c) => result.undo(c)) });
    };
    const payTransactionWithUndo = (id: string, name: string, amount: number) => {
      updateData((c) => markTransactionPaid(c, id));
      toast(paidMessage(name, amount, data.currency), "check-circle", 7000, { label: "Desfazer", onPress: () => updateData((c) => setTransactionPaid(c, id, false)) });
    };
    // Olha este mês e o próximo: no fim do mês, a conta do dia 2 já aparece (como nos avisos).
    const m0 = today.slice(0, 7), months = [m0, addMonths(m0, 1)];
    // Conta do mês passado que ficou sem pagar continua aparecendo como atrasada, mas só quando
    // há sinal de que ela já existia (algum mês anterior pago), para conta nova não surgir atrasada.
    const prev = addMonths(m0, -1);
    const prevShown = new Set<string>();
    data.recurringBills.filter((b) => b.active).forEach((bill) => {
      if (!bill.paidMonths.includes(prev) && bill.paidMonths.some((pm) => pm < prev)) {
        const st = billStatus(bill, prev);
        if (st.days < 0) prevShown.add(bill.id);
        if (st.days < 0) items.push({ key: `bill-${bill.id}-${prev}`, title: bill.name, detail: "Conta fixa do mês passado", days: st.days, amount: bill.amount, onPay: () => payWithUndo(bill, prev) });
      }
      for (const m of months) {
        const st = billStatus(bill, m);
        if (st.paid || st.days > 5 || (m !== m0 && st.days < 0)) continue;
        items.push({ key: `bill-${bill.id}-${m}`, title: bill.name, detail: "Conta fixa", days: st.days, amount: bill.amount, onPay: () => payWithUndo(bill, m) });
      }
    });
    data.transactions.filter((t) => t.kind === "expense" && !t.paid && t.dueDate && !shownAsBill(data.recurringBills, t, months) && !(t.recurringBillId && prevShown.has(t.recurringBillId) && t.dueDate.startsWith(prev))).forEach((t) => {
      const d = daysUntil(t.dueDate);
      if (d !== null && d <= 5) items.push({ key: `tx-${t.id}`, title: t.merchant, detail: "Despesa pendente", days: d, amount: t.amount, onPay: () => payTransactionWithUndo(t.id, t.merchant, t.amount) });
    });
    // A fatura que vence nos próximos dias costuma ser a que já fechou (mês anterior ao atual), então olha todas.
    const invoice = cardInvoices(data.transactions, data.creditCard).find((i) => { const d = daysUntil(i.dueDate); return i.total > 0 && d !== null && d >= 0 && d <= 7; });
    if (invoice) { const d = daysUntil(invoice.dueDate); if (d !== null) items.push({ key: "card", title: "Fatura do cartão", detail: `Vence ${displayDate(invoice.dueDate)}`, days: d, amount: invoice.total }); }
    return items.sort((a, b) => a.days - b.days);
  })();
  const tasksToday = openTasks.filter((task) => task.dueDate && task.dueDate <= today).slice(0, 5);
  const studySoon = data.studyItems.filter((item) => !item.done && item.dueDate && (daysUntil(item.dueDate) ?? 99) <= 3).sort((a, b) => a.dueDate.localeCompare(b.dueDate)).slice(0, 3);
  const doneToday = plannedHabits.filter((h) => completed.includes(h.id)).length;
  const streak = habitStreak(data.completedByDate, data.habits, today);
  const toggleHabit = (id: string) => {
    const wasDone = completed.includes(id);
    updateData((c) => { const list = c.completedByDate[today] ?? []; return { ...c, completedByDate: { ...c.completedByDate, [today]: list.includes(id) ? list.filter((x) => x !== id) : [...list, id] } }; });
    if (!wasDone) showToast(doneToday + 1 === plannedHabits.length ? "Todos os hábitos de hoje feitos! 🎉" : `Hábito feito · ${doneToday + 1}/${plannedHabits.length} hoje`);
  };
  const hasMoneyThisMonth = personalThisMonth.length > 0;
  const firstSteps = [
    { key: "money", label: "Registrar o primeiro gasto ou receita", done: data.transactions.length > 0, onPress: () => setQuickOpen(true) },
    { key: "habit", label: "Marcar um hábito como feito", done: Object.values(data.completedByDate).some((l) => l.length > 0), onPress: () => router.push(plannedHabits.length ? "/habits" : { pathname: "/habits", params: { create: "habit" } }) },
    { key: "task", label: "Criar uma tarefa", done: data.tasks.length > 0, onPress: () => router.push({ pathname: "/tasks", params: { create: "1" } }) },
    { key: "reminder", label: "Configurar um lembrete", done: data.reminders.length > 0 || data.recurringBills.length > 0, onPress: () => router.push("/reminders") },
  ];
  const firstStepsDone = firstSteps.filter((x) => x.done).length;
  const showFirstSteps = !firstStepsHidden && firstStepsDone < firstSteps.length && !hasDemoData(data);
  const tip = tipFor(data.profile);
  const tipGo = tipAction(tip);
  const completeTask = (id: string) => { updateData((c) => ({ ...c, tasks: c.tasks.map((t) => t.id === id ? { ...t, status: "done", updatedAt: new Date().toISOString() } : t) })); showToast("Tarefa concluída."); };
  const dateLabel = rawDateLabel.charAt(0).toLocaleUpperCase("pt-BR") + rawDateLabel.slice(1);

  const openCapture = (target: CaptureTarget) => {
    setCaptureOpen(false);
    if (target === "notes") router.push({ pathname: "/notes", params: { create: "1" } });
    if (target === "finance") router.push({ pathname: "/finance", params: { create: "1" } });
    if (target === "habit") router.push({ pathname: "/habits", params: { create: "habit" } });
    if (target === "health") router.push({ pathname: "/habits", params: { create: "health" } });
    if (target === "tasks") router.push({ pathname: "/tasks", params: { create: "1" } });
  };

  return (
    <Page>
      <Header eyebrow={`DÁ CONTA · ${dateLabel.toUpperCase()}`} title="Hoje." subtitle={data.profile.name ? `${greeting(data.profile.name, now)} O que importa agora, numa tela só.` : "O que importa agora, numa tela só."} right={<IconButton name="bell-outline" label="Lembretes" onPress={() => router.push("/reminders")} />} />
      <OfflineBanner />
      <StorageBanner />
      {hasDemoData(data) ? <Pressable onPress={() => { updateData((c) => removeDemoData(c)); showToast("Dados de exemplo removidos."); }} accessibilityRole="button" style={demoBanner}><MaterialCommunityIcons name="flask-outline" size={18} color="#80611E" /><Text style={{ flex: 1, color: "#80611E", fontFamily: SANS, fontSize: 12, fontWeight: "700" }}>Você está vendo dados de exemplo. Toque para remover e começar com os seus.</Text></Pressable> : null}
      {showAccountNudge ? <View style={nudge}>
        <MaterialCommunityIcons name="cloud-upload-outline" size={20} color={C.blueDark} />
        <View style={{ flex: 1, gap: 6 }}>
          <Text style={{ color: C.ink, fontFamily: SANS, fontSize: 13, fontWeight: "700" }}>Não perca seus dados</Text>
          <Text style={{ color: C.muted, fontFamily: SANS, fontSize: 12, lineHeight: 17 }}>Crie uma conta grátis e seus registros ficam salvos mesmo se trocar de celular ou limpar o navegador.</Text>
          <View style={{ flexDirection: "row", gap: 14 }}>
            <Pressable onPress={() => router.push("/settings")} accessibilityRole="button"><Text style={{ color: C.blueDark, fontFamily: SANS, fontSize: 13, fontWeight: "800" }}>Criar conta</Text></Pressable>
            <Pressable onPress={() => { writeFlag("nyvo.account-nudge", "dismissed"); setAccountNudgeHidden(true); showToast("Tudo bem. Dá para criar a conta quando quiser em Configurações."); }} accessibilityRole="button"><Text style={{ color: C.muted, fontFamily: SANS, fontSize: 13, fontWeight: "700" }}>Agora não</Text></Pressable>
          </View>
        </View>
      </View> : null}
      {showFirstSteps ? <Card style={{ gap: 10 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
          <MaterialCommunityIcons name="flag-checkered" size={20} color={C.green} />
          <View style={{ flex: 1 }}><Text style={pillarTitle}>Primeiros passos</Text><Text style={pillarDetail}>{firstStepsDone} de {firstSteps.length} feitos · leva 2 minutos</Text></View>
          <Pressable onPress={() => { writeFlag("nyvo.first-steps", "hidden"); setFirstStepsHidden(true); }} accessibilityRole="button" accessibilityLabel="Esconder primeiros passos" hitSlop={10}><MaterialCommunityIcons name="close" size={18} color={C.muted} /></Pressable>
        </View>
        <ProgressBar value={firstStepsDone} max={firstSteps.length} />
        {firstSteps.map((item) => <Pressable key={item.key} disabled={item.done} onPress={item.onPress} accessibilityRole="button" accessibilityState={{ checked: item.done, disabled: item.done }} style={({ pressed }) => [stepRow, { opacity: pressed ? 0.75 : 1 }]}>
          <MaterialCommunityIcons name={item.done ? "check-circle" : "circle-outline"} size={21} color={item.done ? C.green : C.muted} />
          <Text style={[pillarTitle, { flex: 1, fontWeight: "600", color: item.done ? C.muted : C.ink, textDecorationLine: item.done ? "line-through" : "none" }]}>{item.label}</Text>
          {item.done ? null : <MaterialCommunityIcons name="chevron-right" size={18} color={C.muted} />}
        </Pressable>)}
      </Card> : null}
      <View style={{ flexDirection: "row", gap: 9 }}>
        <SummaryKpi icon="wallet-outline" label="Saldo do mês" value={hasMoneyThisMonth ? money(monthlyBalance, data.currency) : "Sem registros"} detail={hasMoneyThisMonth ? "Entradas menos saídas" : "Toque para começar"} tone="green" onPress={() => router.push("/finance")} />
        <SummaryKpi icon="calendar-alert" label="Contas da semana" value={dueItems.length ? money(dueItems.reduce((sum, item) => sum + item.amount, 0), data.currency) : "Nada vencendo"} detail={dueItems.length ? `${dueItems.length} ${dueItems.length === 1 ? "conta" : "contas"} para olhar` : "Semana tranquila"} tone={dueItems.some((item) => item.days < 0) ? "danger" : "amber"} onPress={() => router.push("/finance")} />
        <SummaryKpi icon="heart-pulse" label="Hábitos de hoje" value={plannedHabits.length ? `${doneToday}/${plannedHabits.length}` : "Nenhum hoje"} detail={plannedHabits.length ? (doneToday === plannedHabits.length ? "Dia completo" : "Feitos até agora") : "Toque para criar"} tone="blue" onPress={() => router.push("/habits")} />
      </View>
      <Card style={{ gap: 13 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
          <View style={[todayIcon, { backgroundColor: C.greenSoft }]}><MaterialCommunityIcons name="chart-bar" size={19} color={C.greenDark} /></View>
          <View style={{ flex: 1 }}><Text style={pillarTitle}>Entradas e saídas do mês</Text><Text style={pillarDetail}>Resumo rápido do seu dinheiro</Text></View>
          <Pressable onPress={() => router.push("/insights")} accessibilityRole="button"><Text style={{ color: C.greenDark, fontFamily: SANS, fontSize: 12, fontWeight: "800" }}>Ver gráficos</Text></Pressable>
        </View>
        {hasMoneyThisMonth ? <View style={{ gap: 11 }}>
          <MoneyBar label="Entradas" value={monthIncome} max={Math.max(monthIncome, monthExpense, 1)} color={C.success} currency={data.currency} />
          <MoneyBar label="Saídas" value={monthExpense} max={Math.max(monthIncome, monthExpense, 1)} color={C.danger} currency={data.currency} />
        </View> : <View style={{ gap: 10, alignItems: "flex-start" }}><Text style={pillarDetail}>Ainda não há entradas nem saídas neste mês.</Text><PrimaryButton title="Adicionar primeira despesa" icon="plus" onPress={() => setQuickOpen(true)} /></View>}
      </Card>
      <PhraseCapture onSaved={showToast} />
      <View style={{ flexDirection: "row", gap: 9 }}>
        <View style={{ flex: 1.55 }}><PrimaryButton title="Registro rápido" onPress={() => setQuickOpen(true)} icon="cash-plus" disabled={loading} /></View>
        <View style={{ flex: 1 }}><PrimaryButton title="Adicionar" tone="light" onPress={() => setCaptureOpen(true)} icon="plus" disabled={loading} /></View>
      </View>
      <Pressable onPress={() => setBrainOpen(true)} disabled={loading} accessibilityRole="button" accessibilityLabel="Abrir o Segundo cérebro" style={({ pressed }) => [brainRow, { opacity: pressed ? 0.8 : 1 }]}>
        <MaterialCommunityIcons name="head-lightbulb-outline" size={22} color={C.green} />
        <View style={{ flex: 1 }}><Text style={pillarTitle}>Segundo cérebro</Text><Text style={pillarDetail}>Despeje tudo o que está na cabeça. O Dá Conta separa em tarefas, compromissos e anotações.</Text></View>
        <MaterialCommunityIcons name="chevron-right" size={18} color={C.muted} />
      </Pressable>
      <OverdueBanner />
      <Pressable onPress={() => router.push("/finance")} accessibilityRole="button" style={({ pressed }) => [{ opacity: pressed ? 0.85 : 1 }]}>
        <Card style={{ backgroundColor: C.greenDeep, borderColor: C.greenDeep, padding: 22, gap: 7, overflow: "hidden" }}>
          <View pointerEvents="none" style={heroGlow} />
          <View pointerEvents="none" style={heroGlowSmall} />
          <Text style={heroEyebrow}>SALDO DO MÊS</Text>
          {hasMoneyThisMonth ? <Text style={heroValue}>{money(monthlyBalance, data.currency)}</Text>
            : <Text style={[heroValue, { fontSize: 20, lineHeight: 26 }]}>Ainda não há movimentos este mês</Text>}
          <Text style={heroSub}>{dueItems.length ? `${dueItems.length} ${dueItems.length === 1 ? "conta vence" : "contas vencem"} nos próximos dias · ${money(dueItems.reduce((sum, item) => sum + item.amount, 0), data.currency)}` : hasMoneyThisMonth ? "Nenhuma conta vencendo nos próximos dias." : "Registre um gasto ou o seu salário e o saldo aparece aqui. Toque para abrir Finanças."}</Text>
        </Card>
      </Pressable>
      {dueItems.length ? <View style={{ gap: 9 }}>
        <SectionTitle title="Vence logo" action="Contas fixas" onAction={() => router.push("/finance")} />
        {dueItems.slice(0, 3).map((item) => <View key={item.key} style={todayRow}>
          <View style={[todayIcon, { backgroundColor: item.days < 0 ? C.dangerSoft : C.amberSoft }]}><MaterialCommunityIcons name="calendar-alert" size={18} color={item.days < 0 ? C.danger : "#80611E"} /></View>
          <View style={{ flex: 1, minWidth: 0 }}><Text numberOfLines={1} style={pillarTitle}>{item.title}</Text><Text style={pillarDetail}>{money(item.amount, data.currency)} · {item.days < 0 ? `atrasada há ${Math.abs(item.days)} d` : item.days === 0 ? "vence hoje" : item.days === 1 ? "vence amanhã" : `vence em ${item.days} d`} · {item.detail}</Text></View>
          {item.onPay ? <Pressable onPress={item.onPay} accessibilityRole="button" accessibilityLabel={`Marcar ${item.title} como paga`} style={smallBtn}><Text style={smallBtnText}>Pagar</Text></Pressable> : null}
        </View>)}
      </View> : null}
      <View style={{ gap: 9 }}>
        <SectionTitle title="Hábitos de hoje" action="Ver todos" onAction={() => router.push("/habits")} />
        {plannedHabits.length ? <View style={{ gap: 6 }}>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
            <Text style={[pillarDetail, { fontSize: 12, color: C.ink, fontWeight: "700" }]}>{doneToday}/{plannedHabits.length} feitos hoje{doneToday === plannedHabits.length ? " · dia completo!" : ""}</Text>
            {streak > 0 ? <View style={streakPill}><MaterialCommunityIcons name="fire" size={14} color="#B5541B" /><Text style={streakText}>{streak} {streak === 1 ? "dia" : "dias"} seguidos</Text></View> : null}
          </View>
          <ProgressBar value={doneToday} max={plannedHabits.length} />
        </View> : null}
        {plannedHabits.length ? plannedHabits.slice(0, 4).map((habit) => { const done = completed.includes(habit.id); return <Pressable key={habit.id} onPress={() => toggleHabit(habit.id)} accessibilityRole="checkbox" accessibilityState={{ checked: done }} style={todayRow}>
          <Pop active={done}><MaterialCommunityIcons name={done ? "checkbox-marked-circle" : "checkbox-blank-circle-outline"} size={24} color={done ? C.success : C.muted} /></Pop>
          <Text style={[pillarTitle, { flex: 1, textDecorationLine: done ? "line-through" : "none", color: done ? C.muted : C.ink }]}>{habit.name}</Text>
          <Text style={pillarDetail}>{habit.reminderTime}</Text>
        </Pressable>; }) : <Card style={{ gap: 10, alignItems: "flex-start" }}><Text style={pillarDetail}>Nenhum hábito para hoje. Comece com um simples, como beber água ou ler 10 páginas.</Text><PrimaryButton title="Criar meu primeiro hábito" tone="light" icon="plus" onPress={() => openCapture("habit")} /></Card>}
      </View>
      {tasksToday.length || studySoon.length ? <View style={{ gap: 9 }}>
        <SectionTitle title="Para fazer" action="Tarefas" onAction={() => router.push("/tasks")} />
        {tasksToday.slice(0, 3).map((task) => <View key={task.id} style={todayRow}>
          <Pressable onPress={() => completeTask(task.id)} accessibilityRole="button" accessibilityLabel={`Concluir ${task.title}`}><MaterialCommunityIcons name="checkbox-blank-outline" size={23} color={C.green} /></Pressable>
          <View style={{ flex: 1, minWidth: 0 }}><Text numberOfLines={1} style={pillarTitle}>{task.title}</Text><Text style={pillarDetail}>{task.dueDate < today ? `Atrasada desde ${displayDate(task.dueDate)}` : "Prazo hoje"}</Text></View>
        </View>)}
        {studySoon.map((item) => <View key={item.id} style={todayRow}>
          <View style={[todayIcon, { backgroundColor: C.blueSoft }]}><MaterialCommunityIcons name={item.kind === "exam" ? "school-outline" : "book-open-variant"} size={18} color={C.blue} /></View>
          <View style={{ flex: 1, minWidth: 0 }}><Text numberOfLines={1} style={pillarTitle}>{item.title}</Text><Text style={pillarDetail}>{item.kind === "exam" ? "Prova" : item.kind === "reading" ? "Leitura" : "Trabalho"} · {displayDate(item.dueDate)}</Text></View>
        </View>)}
      </View> : null}
      <Card style={{ flexDirection: "row", gap: 11, alignItems: "flex-start", backgroundColor: C.blueSoft, borderColor: "transparent" }}>
        <MaterialCommunityIcons name="lightbulb-on-outline" size={20} color={C.blueDark} />
        <View style={{ flex: 1, gap: 4 }}><Text style={{ color: C.blueDark, fontFamily: SANS, fontSize: 11, fontWeight: "800", letterSpacing: 1 }}>DICA PARA VOCÊ</Text><Text style={{ color: C.ink, fontFamily: SANS, fontSize: 13, lineHeight: 19 }}>{tip}</Text><View style={{ flexDirection: "row", gap: 14, flexWrap: "wrap" }}>{tipGo ? <Pressable onPress={() => router.push(tipGo.path)} accessibilityRole="button"><Text style={{ color: C.blueDark, fontFamily: SANS, fontSize: 12, fontWeight: "800" }}>{tipGo.label} →</Text></Pressable> : null}{!data.profile.occupation && !data.profile.interests.length ? <Pressable onPress={() => router.push("/support")} accessibilityRole="button"><Text style={{ color: C.blueDark, fontFamily: SANS, fontSize: 12, fontWeight: "700" }}>Personalizar dicas</Text></Pressable> : null}</View></View>
      </Card>
      <Pressable onPress={() => router.push("/insights")} accessibilityRole="button" style={({ pressed }) => [todayRow, { opacity: pressed ? 0.8 : 1 }]}>
        <View style={[todayIcon, { backgroundColor: C.greenSoft }]}><MaterialCommunityIcons name="chart-box-outline" size={19} color={C.green} /></View>
        <View style={{ flex: 1 }}><Text style={pillarTitle}>Gráficos</Text><Text style={pillarDetail}>Dinheiro, hábitos, água e tarefas em gráficos</Text></View>
        <MaterialCommunityIcons name="chevron-right" size={20} color={C.muted} />
      </Pressable>
      <View style={{ gap: 12 }}>
        <SectionTitle title="Seus pilares" />
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
          <PillarCard wide={widePillars} tone="notes" icon="note-text-outline" title="Anotações" metric={loading ? "Carregando" : `${data.notes.length} ${data.notes.length === 1 ? "nota" : "notas"}`} detail={loading ? "Preparando seus dados locais" : "Ideias salvas e pesquisáveis"} onPress={() => router.push("/notes")} />
          <PillarCard wide={widePillars} tone="money" icon="wallet-outline" title="Finanças" metric={loading ? "Carregando" : hasMoneyThisMonth ? money(monthlyBalance, data.currency) : "Sem movimentos este mês"} detail={loading ? "Preparando seus dados locais" : "Saldo deste mês · contas fixas, cartão e metas"} onPress={() => router.push("/finance")} />
          <PillarCard wide={widePillars} tone="routine" icon="heart-pulse" title="Hábitos & Saúde" metric={loading ? "Carregando" : plannedHabits.length ? `${completed.filter((id) => plannedHabits.some((habit) => habit.id === id)).length}/${plannedHabits.length} rotinas` : `${data.healthLogs.filter((log) => log.date === today).length} registros de saúde`} detail={loading ? "Preparando seus dados locais" : "Check-ins, água e atividades do dia"} onPress={() => router.push("/habits")} />
          <PillarCard wide={widePillars} tone="tasks" icon="checkbox-marked-circle-outline" title="Tarefas" metric={loading ? "Carregando" : tasksDue ? `${tasksDue} para hoje ou atrasadas` : `${openTasks.length} em aberto`} detail={loading ? "Preparando seus dados locais" : "Prioridades, próximos prazos e backlog"} onPress={() => router.push("/tasks")} />
        </View>
      </View>
      <AppModal visible={captureOpen} title="O que você quer adicionar?" subtitle="Escolha um tipo de registro. Você pode completar os detalhes no formulário seguinte." onClose={() => setCaptureOpen(false)}>
        <CaptureOption icon="note-plus-outline" title="Nota rápida" detail="Uma ideia, anotação ou referência" onPress={() => openCapture("notes")} />
        <CaptureOption icon="cash-plus" title="Movimento financeiro" detail="Receita ou despesa pessoal ou de viagem" onPress={() => openCapture("finance")} />
        <CaptureOption icon="checkbox-marked-circle-outline" title="Novo hábito" detail="Crie uma rotina semanal e defina um lembrete" onPress={() => openCapture("habit")} />
        <CaptureOption icon="heart-plus-outline" title="Registro de saúde" detail="Água, atividade física, leitura ou estudo" onPress={() => openCapture("health")} />
        <CaptureOption icon="playlist-plus" title="Tarefa" detail="Próximo passo, prioridade ou prazo" onPress={() => openCapture("tasks")} />
      </AppModal>
      <QuickAddModal visible={quickOpen} onClose={() => setQuickOpen(false)} onSaved={showToast} />
      <SecondBrainModal visible={brainOpen} onClose={() => setBrainOpen(false)} />
    </Page>
  );
}

function SummaryKpi({ icon, label, value, detail, tone, onPress }: { icon: React.ComponentProps<typeof MaterialCommunityIcons>["name"]; label: string; value: string; detail: string; tone: "green" | "amber" | "danger" | "blue"; onPress: () => void }) {
  const tones = { green: { bg: C.successSoft, color: C.successDark }, amber: { bg: C.amberSoft, color: C.amberText }, danger: { bg: C.dangerSoft, color: C.danger }, blue: { bg: C.blueSoft, color: C.blueDark } } as const;
  return <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`${label}: ${value}. ${detail}`} style={({ pressed }) => [{ flex: 1, minWidth: 0, opacity: pressed ? 0.82 : 1 }]}>
    <Card style={{ minHeight: 112, gap: 8, padding: 13 }}>
      <View style={[todayIcon, { width: 36, height: 36, borderRadius: 12, backgroundColor: tones[tone].bg }]}><MaterialCommunityIcons name={icon} size={18} color={tones[tone].color} /></View>
      <View style={{ gap: 2 }}><Text numberOfLines={1} style={kpiLabel}>{label}</Text><Text numberOfLines={1} adjustsFontSizeToFit style={kpiValue}>{value}</Text><Text numberOfLines={2} style={pillarDetail}>{detail}</Text></View>
    </Card>
  </Pressable>;
}

function MoneyBar({ label, value, max, color, currency }: { label: string; value: number; max: number; color: string; currency: string }) {
  const pct = Math.max(value > 0 ? 4 : 0, Math.min(100, (value / max) * 100));
  return <View style={{ gap: 6 }}>
    <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 10 }}><Text style={[pillarTitle, { fontSize: 13 }]}>{label}</Text><Text style={{ color, fontFamily: SANS, fontSize: 14, fontWeight: "800" }}>{money(value, currency)}</Text></View>
    <View accessibilityLabel={`${label}: ${money(value, currency)}`} style={{ height: 10, borderRadius: 999, backgroundColor: C.line, overflow: "hidden" }}><View style={{ width: `${pct}%`, height: "100%", borderRadius: 999, backgroundColor: color }} /></View>
  </View>;
}

function ProgressBar({ value, max }: { value: number; max: number }) {
  return <AnimatedProgress value={value} max={max} color={C.green} track={C.line} />;
}

function PillarCard({ icon, title, metric, detail, onPress, wide, tone = "routine" }: { icon: React.ComponentProps<typeof MaterialCommunityIcons>["name"]; title: string; metric: string; detail: string; onPress: () => void; wide?: boolean; tone?: "notes" | "money" | "routine" | "tasks" }) {
  const tones = { notes: { bg: "#E9EDF7", color: "#43557E" }, money: { bg: C.blueSoft, color: C.blueDark }, routine: { bg: C.successSoft, color: C.successDark }, tasks: { bg: C.amberSoft, color: C.amberText } } as const;
  return <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`${title}. ${metric}. ${detail}`} style={({ pressed }) => [{ width: wide ? "48.8%" : "100%", opacity: pressed ? 0.82 : 1 }]}>
    <Card style={{ minHeight: 112, flexDirection: "row", alignItems: "center", gap: 12, padding: 16 }}>
      <View style={[pillarIcon, { backgroundColor: tones[tone].bg }]}><MaterialCommunityIcons name={icon} size={21} color={tones[tone].color} /></View>
      <View style={{ flex: 1, gap: 3 }}><Text style={pillarTitle}>{title}</Text><Text style={pillarMetric}>{metric}</Text><Text style={pillarDetail}>{detail}</Text></View>
      <MaterialCommunityIcons name="chevron-right" size={20} color={C.muted} />
    </Card>
  </Pressable>;
}

function CaptureOption({ icon, title, detail, onPress }: { icon: React.ComponentProps<typeof MaterialCommunityIcons>["name"]; title: string; detail: string; onPress: () => void }) {
  return <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => [captureRow, { opacity: pressed ? 0.78 : 1 }]}>
    <View style={pillarIcon}><MaterialCommunityIcons name={icon} size={21} color={C.greenDark} /></View>
    <View style={{ flex: 1, gap: 3 }}><Text style={pillarTitle}>{title}</Text><Text style={pillarDetail}>{detail}</Text></View>
    <MaterialCommunityIcons name="chevron-right" size={19} color={C.muted} />
  </Pressable>;
}

const heroGlow = { position: "absolute" as const, width: 230, height: 230, borderRadius: 115, right: -92, top: -128, backgroundColor: C.green, opacity: 0.5 };
const heroGlowSmall = { position: "absolute" as const, width: 96, height: 96, borderRadius: 48, right: 72, bottom: -66, backgroundColor: C.violet, opacity: 0.45 };
const heroEyebrow = { color: "rgba(255,255,255,0.72)", fontFamily: SANS, fontSize: 11, fontWeight: "800" as const, letterSpacing: 1.35 };
const heroSub = { color: "rgba(255,255,255,0.84)", fontFamily: SANS, fontSize: 14, lineHeight: 20, maxWidth: 620 };
const pillarIcon = { width: 47, height: 47, borderRadius: 16, backgroundColor: C.greenSoft, alignItems: "center" as const, justifyContent: "center" as const };
const kpiLabel = { color: C.muted, fontFamily: SANS, fontSize: 11, fontWeight: "800" as const, letterSpacing: 0.2 };
const kpiValue = { color: C.ink, fontFamily: SANS, fontSize: 18, lineHeight: 22, fontWeight: "800" as const, letterSpacing: -0.4 };
const pillarTitle = { color: C.ink, fontFamily: SANS, fontSize: 15, fontWeight: "800" as const, letterSpacing: -0.2 };
const pillarMetric = { color: C.greenDark, fontFamily: SANS, fontSize: 15, fontWeight: "800" as const };
const pillarDetail = { color: C.muted, fontFamily: SANS, fontSize: 12, lineHeight: 17 };
const captureRow = { minHeight: 68, flexDirection: "row" as const, alignItems: "center" as const, gap: 12, paddingHorizontal: 5, borderBottomWidth: 1, borderBottomColor: C.line };
const heroValue = { color: "#FFFFFF", fontFamily: SANS, fontSize: 38, lineHeight: 44, fontWeight: "800" as const, letterSpacing: -1.1 };
const todayRow = { flexDirection: "row" as const, alignItems: "center" as const, gap: 12, backgroundColor: C.surface, borderWidth: 1, borderColor: C.line, borderRadius: 19, paddingHorizontal: 14, paddingVertical: 13, shadowColor: C.shadow, shadowOpacity: 0.04, shadowRadius: 14, shadowOffset: { width: 0, height: 5 }, elevation: 1 };
const todayIcon = { width: 40, height: 40, borderRadius: 14, alignItems: "center" as const, justifyContent: "center" as const };
const smallBtn = { backgroundColor: C.green, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 9 };
const smallBtnText = { color: "#FFFFFF", fontFamily: SANS, fontSize: 12, fontWeight: "800" as const };
const demoBanner = { flexDirection: "row" as const, alignItems: "center" as const, gap: 9, backgroundColor: C.amberSoft, borderRadius: 14, padding: 12 };
const nudge = { flexDirection: "row" as const, gap: 11, alignItems: "flex-start" as const, backgroundColor: C.blueSoft, borderRadius: 16, padding: 13 };
const stepRow = { flexDirection: "row" as const, alignItems: "center" as const, gap: 10, paddingVertical: 7 };
const streakPill = { flexDirection: "row" as const, alignItems: "center" as const, gap: 4, paddingHorizontal: 9, paddingVertical: 4, borderRadius: 999, backgroundColor: "#FCEBDD" };
const streakText = { color: "#8A3F12", fontFamily: SANS, fontSize: 11, fontWeight: "800" as const };
const brainRow = { flexDirection: "row" as const, alignItems: "center" as const, gap: 12, padding: 16, borderRadius: 20, borderWidth: 1, borderColor: "transparent", backgroundColor: C.greenSoft };
