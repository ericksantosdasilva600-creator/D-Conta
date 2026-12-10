import { habitStreak } from "@/lib/habit-streak";
import React, { useRef, useState } from "react";
import { Animated, Easing, Pressable, ScrollView, Text, View, useWindowDimensions } from "react-native";
import { router } from "expo-router";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { AppModal, BrandMark, Card, IconButton, OfflineBanner, Page, PrimaryButton, SearchContext, SectionTitle, StorageBanner } from "@/components/app-ui";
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
import { AnimatedProgress, CheckDraw, CountUp, Pop, Rise, Tilt, useDrawProgress } from "@/components/motion";
import Svg, { Circle, Defs, LinearGradient as SvgGradient, Path, Polyline, Stop } from "react-native-svg";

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

  const [range, setRange] = useState<"Semana" | "Mês">("Semana");
  const [showMore, setShowMore] = useState(false);
  const [todayTab, setTodayTab] = useState<"habitos" | "tarefas">("habitos");
  const evolution = (() => {
    const days = range === "Semana" ? 7 : 30;
    const pts: { label: string; value: number }[] = [];
    for (let i = days - 1; i >= 0; i--) {
      const d = new Date(now); d.setDate(d.getDate() - i);
      const key = localDateKey(d);
      const value = data.transactions.filter((t) => t.scope === "personal" && t.date <= key).reduce((sum, t) => sum + (t.kind === "income" ? t.amount : -t.amount), 0);
      pts.push({ label: range === "Semana" ? "DSTQQSS"[d.getDay()] : String(d.getDate()), value });
    }
    return pts;
  })();
  const activities = [
    ...data.transactions.slice().sort((a, b) => (b.createdAt ?? b.date).localeCompare(a.createdAt ?? a.date)).slice(0, 4).map((t) => ({ key: `tx-${t.id}`, icon: t.kind === "income" ? "arrow-down-circle-outline" : "arrow-up-circle-outline", title: `${t.kind === "income" ? "Receita" : "Despesa"} registrada: ${t.merchant}`, detail: displayDate(t.date), amount: `${t.kind === "income" ? "+" : "−"} ${money(t.amount, data.currency)}`, color: t.kind === "income" ? C.success : C.danger })),
    ...data.tasks.filter((t) => t.status === "done").sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 3).map((t) => ({ key: `task-${t.id}`, icon: "check-circle-outline", title: `Tarefa concluída: ${t.title}`, detail: displayDate(t.updatedAt.slice(0, 10)), amount: "", color: C.success })),
    ...data.notes.slice().sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 2).map((n) => ({ key: `note-${n.id}`, icon: "note-text-outline", title: `Anotação: ${n.title || "Sem título"}`, detail: displayDate(n.updatedAt.slice(0, 10)), amount: "", color: C.green })),
    ...plannedHabits.filter((h) => completed.includes(h.id)).slice(0, 3).map((h) => ({ key: `habit-${h.id}`, icon: "heart-pulse", title: `Hábito marcado: ${h.name}`, detail: "Hoje", amount: "", color: C.success })),
  ].slice(0, 5);
  const wide = width >= 1024;
  const priority = (() => {
    const overdue = dueItems.find((i) => i.days < 0);
    if (overdue) return { icon: "alert-circle-outline", title: `${overdue.title} está atrasada`, detail: `${money(overdue.amount, data.currency)} · resolva primeiro para não virar juro`, action: "Ver contas", go: () => router.push({ pathname: "/finance", params: { section: "Contas fixas" } }) };
    const dueToday = dueItems.find((i) => i.days === 0);
    if (dueToday) return { icon: "calendar-alert", title: `${dueToday.title} vence hoje`, detail: money(dueToday.amount, data.currency), action: "Ver contas", go: () => router.push({ pathname: "/finance", params: { section: "Contas fixas" } }) };
    if (tasksToday.length) return { icon: "checkbox-marked-circle-outline", title: tasksToday[0].title, detail: tasksToday.length > 1 ? `E mais ${tasksToday.length - 1} tarefa(s) para hoje` : "Tarefa para hoje", action: "Abrir tarefas", go: () => router.push("/tasks") };
    const left = plannedHabits.length - doneToday;
    if (left > 0) return { icon: "heart-pulse", title: `Faltam ${left} hábito(s) de hoje`, detail: `${doneToday} de ${plannedHabits.length} feitos`, action: "Marcar agora", go: () => setTodayTab("habitos") };
    return { icon: "check-circle-outline", title: "Dia em ordem", detail: "Nada vencendo nem pendente por aqui.", action: "Registrar algo", go: () => setQuickOpen(true) };
  })();

  const weekStart = (() => { const d = new Date(now); d.setDate(d.getDate() - 6); return localDateKey(d); })();
  const weekTx = data.transactions.filter((t) => t.scope === "personal" && t.date >= weekStart && t.date <= today);
  const weekIncome = weekTx.filter((t) => t.kind === "income").reduce((sum, t) => sum + t.amount, 0);
  const weekExpense = weekTx.filter((t) => t.kind === "expense").reduce((sum, t) => sum + t.amount, 0);
  const weekHabits = Object.entries(data.completedByDate).filter(([day]) => day >= weekStart && day <= today).reduce((n, [, list]) => n + list.length, 0);
  const weekTasks = data.tasks.filter((t) => t.status === "done" && t.updatedAt.slice(0, 10) >= weekStart).length;
  const openSearch = React.useContext(SearchContext);
  const [scene, setScene] = useState(0);
  const sceneRef = useRef<ScrollView>(null);
  const [scenesBoxW, setScenesBoxW] = useState(0);
  // Computador: as três cenas lado a lado, aproveitando a largura.
  // Celular: uma cena por vez, deslizando com a espiada da próxima.
  const sceneW = wide && scenesBoxW > 0 ? Math.floor((scenesBoxW - 24) / 3) : Math.min(width - 40, 600) * 0.88;
  const goScene = (i: number) => { setScene(i); sceneRef.current?.scrollTo({ x: i * (sceneW + 12), animated: true }); };
  const spentPct = monthIncome > 0 ? Math.min(1, monthExpense / monthIncome) : 0;

  return (
    <Page>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 11 }}>
        <BrandMark size={40} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text numberOfLines={1} style={topBrand}>Dá Conta</Text>
          <Text numberOfLines={1} style={topDate}>{dateLabel}</Text>
        </View>
        {openSearch ? <IconButton name="magnify" label="Buscar e perguntar ao assistente" onPress={openSearch} /> : null}
        <IconButton name="bell-outline" label="Lembretes" onPress={() => router.push("/reminders")} />
      </View>
      <OfflineBanner />
      <StorageBanner />
      <Rise delay={0}><View style={{ marginTop: 6 }}>
        <View pointerEvents="none" style={[stageLayer, { backgroundColor: C.sun, transform: [{ rotate: "-2.2deg" }, { translateY: 10 }] }]} />
        <View pointerEvents="none" style={[stageLayer, { backgroundColor: "#2E7D74", transform: [{ rotate: "1.6deg" }, { translateY: 5 }] }]} />
        <View style={stage}>
          <Text style={stageEyebrow}>AGORA · {priority.detail.toUpperCase()}</Text>
          <Text style={stageTitle}>{priority.title}</Text>
          <View style={stageDivider} />
          <Pressable onPress={() => router.push("/finance")} accessibilityRole="button" accessibilityLabel={`Saldo do mês: ${hasMoneyThisMonth ? money(monthlyBalance, data.currency) : "sem registros"}. Abrir Financeiro`} style={({ pressed }) => [{ opacity: pressed ? 0.85 : 1 }]}>
            <Text style={stageLabel}>SALDO DO MÊS</Text>
            <Text numberOfLines={1} adjustsFontSizeToFit style={stageBalance}>{hasMoneyThisMonth ? <CountUp value={monthlyBalance} format={(n) => money(n, data.currency)} /> : "Sem registros"}</Text>
          </Pressable>
          <View style={{ flexDirection: "row", gap: 18 }}>
            <Text style={stageTicker}>↑ <Text style={{ color: "#7BD8A8", fontWeight: "800" }}>{money(monthIncome, data.currency)}</Text> entrou</Text>
            <Text style={stageTicker}>↓ <Text style={{ color: "#F0A08E", fontWeight: "800" }}>{money(monthExpense, data.currency)}</Text> saiu</Text>
          </View>
          <View style={stageTrack}><View style={[stageFill, { width: `${Math.round(spentPct * 100)}%` }]} /></View>
          <Text style={stageHint}>{monthIncome > 0 ? `${Math.round(spentPct * 100)}% do que entrou já saiu` : "Registre a primeira entrada para ver o ritmo do mês"}</Text>
          <View style={{ flexDirection: "row", gap: 10, marginTop: 4 }}>
            <Pressable onPress={priority.go} accessibilityRole="button" accessibilityLabel={`Prioridade de hoje: ${priority.title}`} style={({ pressed }) => [stageCta, { transform: [{ scale: pressed ? 0.95 : 1 }] }]}>
              <MaterialCommunityIcons name={priority.icon as never} size={19} color={C.stage} />
              <Text style={stageCtaText}>{priority.action}</Text>
            </Pressable>
            <Pressable onPress={() => setQuickOpen(true)} disabled={loading} accessibilityRole="button" accessibilityLabel="Registro rápido" style={({ pressed }) => [stageGhost, { transform: [{ scale: pressed ? 0.95 : 1 }] }]}>
              <MaterialCommunityIcons name="cash-plus" size={19} color="#FFFFFF" />
              <Text style={stageGhostText}>Registrar</Text>
            </Pressable>
          </View>
        </View>
      </View></Rise>
      {hasDemoData(data) ? <Pressable onPress={() => { updateData((c) => removeDemoData(c)); showToast("Dados de exemplo removidos."); }} accessibilityRole="button" style={demoBanner}><MaterialCommunityIcons name="flask-outline" size={16} color="#80611E" /><Text style={{ flex: 1, color: "#80611E", fontFamily: SANS, fontSize: 12, fontWeight: "700" }}>Dados de exemplo — toque para remover e usar os seus.</Text><MaterialCommunityIcons name="close" size={16} color="#80611E" /></Pressable> : null}
      {showAccountNudge ? <View style={nudge}>
        <MaterialCommunityIcons name="cloud-upload-outline" size={18} color={C.blueDark} />
        <Text style={{ flex: 1, color: C.ink, fontFamily: SANS, fontSize: 12.5, lineHeight: 17 }}><Text style={{ fontWeight: "800" }}>Não perca seus dados.</Text> Conta grátis salva tudo se trocar de celular.</Text>
        <Pressable onPress={() => router.push("/settings")} accessibilityRole="button" style={{ minHeight: 44, minWidth: 44, alignItems: "center", justifyContent: "center" }}><Text style={{ color: C.blueDark, fontFamily: SANS, fontSize: 13, fontWeight: "800" }}>Criar</Text></Pressable>
        <Pressable onPress={() => { writeFlag("nyvo.account-nudge", "dismissed"); setAccountNudgeHidden(true); }} accessibilityRole="button" accessibilityLabel="Agora não" style={{ minHeight: 44, minWidth: 44, alignItems: "center", justifyContent: "center" }}><MaterialCommunityIcons name="close" size={17} color={C.muted} /></Pressable>
      </View> : null}
      <View style={{ gap: 10 }} onLayout={(e) => setScenesBoxW(e.nativeEvent.layout.width)}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          {["Vencimentos", "Hoje", "Evolução"].map((label, i) => <Pressable key={label} onPress={() => goScene(i)} accessibilityRole="tab" accessibilityState={{ selected: scene === i }} style={({ pressed }) => [sceneChip, scene === i ? { backgroundColor: C.stage } : null, { transform: [{ scale: pressed ? 0.94 : 1 }] }]}><Text style={[sceneChipText, scene === i ? { color: "#FFFFFF" } : null]}>{label}</Text></Pressable>)}
          {wide ? null : <Text style={{ marginLeft: "auto", color: C.muted, fontFamily: SANS, fontSize: 11, fontWeight: "700" }}>deslize →</Text>}
        </View>
        <ScrollView ref={sceneRef} horizontal pagingEnabled={false} snapToInterval={sceneW + 12} decelerationRate="fast" showsHorizontalScrollIndicator={false}
          onMomentumScrollEnd={(e) => setScene(Math.max(0, Math.min(2, Math.round(e.nativeEvent.contentOffset.x / (sceneW + 12)))))}
          style={{ marginHorizontal: -20 }} contentContainerStyle={{ paddingHorizontal: 20, gap: 12 }}>
          <View style={[sceneCard, { width: sceneW }]}>
          <View><Text style={pillarTitle}>Próximos vencimentos</Text><Text style={pillarDetail}>Contas para não esquecer</Text></View>
          {dueItems.length ? dueItems.slice(0, 3).map((item) => <View key={item.key} style={dueRow}>
            <View style={{ flex: 1, minWidth: 0 }}><Text numberOfLines={1} style={pillarTitle}>{item.title}</Text><Text style={pillarDetail}>{item.days < 0 ? `Atrasada há ${Math.abs(item.days)} dias` : item.days === 0 ? "Vence hoje" : item.days === 1 ? "Vence amanhã" : `Vence em ${item.days} dias`} · {item.detail}</Text></View>
            <View style={{ alignItems: "flex-end", gap: 5 }}>
              <Text style={{ color: C.ink, fontFamily: SANS, fontSize: 14, fontWeight: "800" }}>{money(item.amount, data.currency)}</Text>
              {item.onPay ? <Pressable onPress={item.onPay} accessibilityRole="button" accessibilityLabel={`Marcar ${item.title} como paga`} style={({ pressed }) => [smallBtn, { transform: [{ scale: pressed ? 0.92 : 1 }] }]}><Text style={smallBtnText}>Pagar</Text></Pressable> : <View style={duePill}><Text style={duePillText}>{item.days < 0 ? "atrasada" : `em ${item.days} d`}</Text></View>}
            </View>
          </View>) : <Text style={pillarDetail}>Nada vencendo nos próximos dias. Semana tranquila.</Text>}
          <Pressable onPress={() => router.push({ pathname: "/finance", params: { section: "Contas fixas" } })} accessibilityRole="button" style={sceneLink}><Text style={{ color: C.greenDark, fontFamily: SANS, fontSize: 12, fontWeight: "800" }}>Ver contas →</Text></Pressable>
          </View>
          <View style={[sceneCard, { width: sceneW }]}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <View style={{ flex: 1 }}><Text style={pillarTitle}>Hoje</Text><Text style={pillarDetail}>{todayTab === "habitos" ? (plannedHabits.length ? `${doneToday} de ${plannedHabits.length} hábitos feitos · toque para marcar` : "Nenhum hábito para hoje") : `${openTasks.length} ${openTasks.length === 1 ? "tarefa" : "tarefas"} em aberto · toque para concluir`}</Text></View>
          {todayTab === "habitos" && streak > 0 ? <View style={streakPill}><MaterialCommunityIcons name="fire" size={14} color="#B5541B" /><Text style={streakText}>{streak} {streak === 1 ? "dia" : "dias"}</Text></View> : null}
        </View>
        <View style={[rangePill, { alignSelf: "flex-start" }]} accessibilityRole="tablist">
          {([["habitos", "Hábitos"], ["tarefas", "Tarefas"]] as const).map(([key, label]) => <Pressable key={key} onPress={() => setTodayTab(key)} accessibilityRole="tab" accessibilityState={{ selected: todayTab === key }} style={[rangeBtn, { minWidth: 104, alignItems: "center", backgroundColor: todayTab === key ? C.green : "transparent" }]}><Text style={[rangeText, todayTab === key ? { color: "#FFFFFF" } : null]}>{label}</Text></Pressable>)}
        </View>
        {todayTab === "habitos" ? <>
          {plannedHabits.length ? <ProgressBar value={doneToday} max={plannedHabits.length} /> : null}
          {plannedHabits.length ? plannedHabits.slice(0, 4).map((habit) => { const done = completed.includes(habit.id); return <Pressable key={habit.id} onPress={() => toggleHabit(habit.id)} accessibilityRole="checkbox" accessibilityState={{ checked: done }} style={dueRow}>
            <View style={{ flex: 1, minWidth: 0 }}><Text style={[pillarTitle, { textDecorationLine: done ? "line-through" : "none", color: done ? C.muted : C.ink }]}>{habit.name}</Text><Text style={pillarDetail}>{habit.reminderTime || "Sem horário"}</Text></View>
            <Pop active={done}><View style={[checkBox, done ? { backgroundColor: C.success, borderColor: C.success } : null]}>{done ? <CheckDraw active={done} /> : null}</View></Pop>
          </Pressable>; }) : <View style={{ gap: 10, alignItems: "flex-start" }}><Text style={pillarDetail}>Comece com um simples, como beber água ou ler 10 páginas.</Text><PrimaryButton title="Criar meu primeiro hábito" tone="light" icon="plus" onPress={() => openCapture("habit")} /></View>}
          <Pressable onPress={() => router.push("/habits")} accessibilityRole="button" style={sceneLink}><Text style={{ color: C.greenDark, fontFamily: SANS, fontSize: 12, fontWeight: "800" }}>Ver hábitos →</Text></Pressable>
        </> : <>
          {tasksToday.length || studySoon.length ? <>
            {tasksToday.slice(0, 3).map((task) => <TaskRow key={task.id} title={task.title} detail={task.dueDate < today ? `Atrasada desde ${displayDate(task.dueDate)}` : "Prazo hoje"} onComplete={() => completeTask(task.id)} />)}
            {studySoon.slice(0, 2).map((item) => <View key={item.id} style={dueRow}>
              <View style={[todayIcon, { backgroundColor: C.blueSoft }]}><MaterialCommunityIcons name={item.kind === "exam" ? "school-outline" : "book-open-variant"} size={18} color={C.blue} /></View>
              <View style={{ flex: 1, minWidth: 0 }}><Text numberOfLines={1} style={pillarTitle}>{item.title}</Text><Text style={pillarDetail}>{item.kind === "exam" ? "Prova" : item.kind === "reading" ? "Leitura" : "Trabalho"} · {displayDate(item.dueDate)}</Text></View>
            </View>)}
          </> : <Text style={pillarDetail}>Nada vencendo hoje. Aproveite ou crie a próxima tarefa.</Text>}
          <View style={{ flexDirection: "row", gap: 16 }}>
            <Pressable onPress={() => router.push("/tasks")} accessibilityRole="button" style={sceneLink}><Text style={{ color: C.greenDark, fontFamily: SANS, fontSize: 12, fontWeight: "800" }}>Ver tarefas →</Text></Pressable>
            <Pressable onPress={() => router.push({ pathname: "/tasks", params: { section: "Estudos" } })} accessibilityRole="button" style={sceneLink}><Text style={{ color: C.blueDark, fontFamily: SANS, fontSize: 12, fontWeight: "800" }}>Estudos e Pomodoro →</Text></Pressable>
          </View>
        </>}
          </View>
          <View style={[sceneCard, { width: sceneW }]}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
            <View style={{ flex: 1 }}><Text style={pillarTitle}>Evolução do saldo</Text><Text style={pillarDetail}>Saldo acumulado · {range === "Semana" ? "últimos 7 dias" : "últimos 30 dias"}</Text></View>
            <RangeSwitch range={range} onChange={setRange} />
          </View>
          <EvolutionChart key={range} points={evolution} currency={data.currency} range={range} />
          <Pressable onPress={() => router.push("/insights")} accessibilityRole="button" style={sceneLink}><Text style={{ color: C.greenDark, fontFamily: SANS, fontSize: 12, fontWeight: "800" }}>Ver relatórios →</Text></Pressable>
          </View>
        </ScrollView>
        <View style={{ flexDirection: "row", justifyContent: "center", gap: 6 }}>
          {[0, 1, 2].map((i) => <View key={i} style={{ width: scene === i ? 22 : 7, height: 7, borderRadius: 4, backgroundColor: scene === i ? C.stage : C.line }} />)}
        </View>
      </View>
      <View style={{ flexDirection: wide ? "row" : "column", gap: 12, alignItems: "stretch" }}>
        <Card style={{ flex: 1, gap: 8 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
            <MaterialCommunityIcons name="bell-alert-outline" size={20} color={C.green} />
            <View style={{ flex: 1 }}><Text style={pillarTitle}>Lembrete de vencimento</Text><Text style={pillarDetail}>{dueItems.length ? `${dueItems[0].title} · ${dueItems[0].days < 0 ? `atrasada há ${Math.abs(dueItems[0].days)} dias` : dueItems[0].days === 0 ? "vence hoje" : dueItems[0].days === 1 ? "vence amanhã" : `vence em ${dueItems[0].days} dias`} · ${money(dueItems[0].amount, data.currency)}` : "Nenhuma conta vencendo nos próximos dias."}</Text></View>
          </View>
          <View style={{ flexDirection: "row", gap: 16 }}>
            <Pressable onPress={() => router.push("/reminders")} accessibilityRole="button" style={sceneLink}><Text style={{ color: C.greenDark, fontFamily: SANS, fontSize: 12, fontWeight: "800" }}>Configurar lembrete →</Text></Pressable>
            <Pressable onPress={() => router.push({ pathname: "/finance", params: { section: "Contas fixas" } })} accessibilityRole="button" style={sceneLink}><Text style={{ color: C.greenDark, fontFamily: SANS, fontSize: 12, fontWeight: "800" }}>Ver contas →</Text></Pressable>
          </View>
        </Card>
        <Card style={{ flex: 1, gap: 8 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
            <MaterialCommunityIcons name="calendar-week-outline" size={20} color={C.green} />
            <View style={{ flex: 1 }}><Text style={pillarTitle}>Resumo semanal</Text><Text style={pillarDetail}>Últimos 7 dias: entrou {money(weekIncome, data.currency)} · saiu {money(weekExpense, data.currency)} · {weekHabits} hábito(s) marcado(s) · {weekTasks} tarefa(s) concluída(s)</Text></View>
          </View>
          <Pressable onPress={() => router.push("/insights")} accessibilityRole="button" style={sceneLink}><Text style={{ color: C.greenDark, fontFamily: SANS, fontSize: 12, fontWeight: "800" }}>Ver relatórios →</Text></Pressable>
        </Card>
      </View>
      <PhraseCapture onSaved={showToast} />
      <View style={{ flexDirection: "row", gap: 9 }}>
        <View style={{ flex: 1.55 }}><PrimaryButton title="Registro rápido" onPress={() => setQuickOpen(true)} icon="cash-plus" disabled={loading} /></View>
        <View style={{ flex: 1 }}><PrimaryButton title="Adicionar" tone="light" onPress={() => setCaptureOpen(true)} icon="plus" disabled={loading} /></View>
      </View>
      {showMore ? <Pressable onPress={() => setBrainOpen(true)} disabled={loading} accessibilityRole="button" accessibilityLabel="Abrir o Segundo cérebro" style={({ pressed }) => [brainRow, { opacity: pressed ? 0.8 : 1 }]}>
        <MaterialCommunityIcons name="head-lightbulb-outline" size={22} color={C.green} />
        <View style={{ flex: 1 }}><Text style={pillarTitle}>Segundo cérebro</Text><Text style={pillarDetail}>Despeje tudo o que está na cabeça. O Dá Conta separa em tarefas, compromissos e anotações.</Text></View>
        <MaterialCommunityIcons name="chevron-right" size={18} color={C.muted} />
      </Pressable> : null}
      <OverdueBanner />
      {showFirstSteps ? <Card style={{ gap: 10 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
          <MaterialCommunityIcons name="flag-checkered" size={20} color={C.green} />
          <View style={{ flex: 1 }}><Text style={pillarTitle}>Comece aqui</Text><Text style={pillarDetail}>{firstStepsDone} de {firstSteps.length} feitos · leva 2 minutos</Text></View>
          <Pressable onPress={() => { writeFlag("nyvo.first-steps", "hidden"); setFirstStepsHidden(true); }} accessibilityRole="button" accessibilityLabel="Esconder o card Comece aqui" hitSlop={10}><MaterialCommunityIcons name="close" size={18} color={C.muted} /></Pressable>
        </View>
        <ProgressBar value={firstStepsDone} max={firstSteps.length} />
        {firstSteps.map((item) => <Pressable key={item.key} disabled={item.done} onPress={item.onPress} accessibilityRole="button" accessibilityState={{ checked: item.done, disabled: item.done }} style={({ pressed }) => [stepRow, { opacity: pressed ? 0.75 : 1 }]}>
          <MaterialCommunityIcons name={item.done ? "check-circle" : "circle-outline"} size={21} color={item.done ? C.green : C.muted} />
          <Text style={[pillarTitle, { flex: 1, fontWeight: "600", color: item.done ? C.muted : C.ink, textDecorationLine: item.done ? "line-through" : "none" }]}>{item.label}</Text>
          {item.done ? null : <MaterialCommunityIcons name="chevron-right" size={18} color={C.muted} />}
        </Pressable>)}
      </Card> : null}
      <Pressable onPress={() => setShowMore((v) => !v)} accessibilityRole="button" accessibilityState={{ expanded: showMore }} accessibilityLabel={showMore ? "Mostrar menos do Início" : "Ver mais do Início: gráfico, calendário, atividades e áreas"} style={({ pressed }) => [moreToggle, { transform: [{ scale: pressed ? 0.985 : 1 }] }]}>
        <Text style={moreToggleText}>{showMore ? "Mostrar menos" : "Ver mais: calendário, atividades e áreas"}</Text>
        <MaterialCommunityIcons name={showMore ? "chevron-up" : "chevron-down"} size={20} color={C.greenDark} />
      </Pressable>
      {showMore ? <>
      <View style={{ flexDirection: wide ? "row" : "column", gap: 12, alignItems: "stretch" }}>
        <Rise delay={60} style={{ flex: 1 }}><CalendarCard now={now} items={dueItems} currency={data.currency} /></Rise>
        <Rise delay={140} style={{ flex: 1 }}><Card style={{ flex: 1, gap: 10 }}>
          <View><Text style={pillarTitle}>Atividades recentes</Text><Text style={pillarDetail}>O que já aconteceu por aqui</Text></View>
          {activities.length ? activities.map((a, ai) => <Rise key={a.key} delay={180 + ai * 60} from={14}><View style={dueRow}>
            <MaterialCommunityIcons name={a.icon as never} size={20} color={a.color} />
            <View style={{ flex: 1, minWidth: 0 }}><Text numberOfLines={1} style={pillarTitle}>{a.title}</Text><Text style={pillarDetail}>{a.detail}</Text></View>
            {a.amount ? <Text style={{ color: a.color, fontFamily: SANS, fontSize: 13, fontWeight: "800" }}>{a.amount}</Text> : null}
          </View></Rise>) : <Text style={pillarDetail}>Suas atividades aparecem aqui quando você registrar algo.</Text>}
        </Card></Rise>
      </View>
      <Card style={{ flexDirection: "row", gap: 11, alignItems: "flex-start", backgroundColor: C.blueSoft, borderColor: "transparent" }}>
        <MaterialCommunityIcons name="lightbulb-on-outline" size={20} color={C.blueDark} />
        <View style={{ flex: 1, gap: 4 }}><Text style={{ color: C.blueDark, fontFamily: SANS, fontSize: 11, fontWeight: "800", letterSpacing: 1 }}>DICA PARA VOCÊ</Text><Text style={{ color: C.ink, fontFamily: SANS, fontSize: 13, lineHeight: 19 }}>{tip}</Text><View style={{ flexDirection: "row", gap: 14, flexWrap: "wrap" }}>{tipGo ? <Pressable onPress={() => router.push(tipGo.path)} accessibilityRole="button"><Text style={{ color: C.blueDark, fontFamily: SANS, fontSize: 12, fontWeight: "800" }}>{tipGo.label} →</Text></Pressable> : null}{!data.profile.occupation && !data.profile.interests.length ? <Pressable onPress={() => router.push("/support")} accessibilityRole="button"><Text style={{ color: C.blueDark, fontFamily: SANS, fontSize: 12, fontWeight: "700" }}>Personalizar dicas</Text></Pressable> : null}</View></View>
      </Card>
      <View style={{ gap: 12 }}>
        <SectionTitle title="Suas áreas" />
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
          <PillarCard wide={widePillars} tone="notes" icon="note-text-outline" title="Anotações" metric={loading ? "Carregando" : `${data.notes.length} ${data.notes.length === 1 ? "nota" : "notas"}`} detail={loading ? "Preparando seus dados locais" : "Ideias salvas e pesquisáveis"} onPress={() => router.push("/notes")} />
          <PillarCard wide={widePillars} tone="money" icon="wallet-outline" title="Financeiro" metric={loading ? "Carregando" : hasMoneyThisMonth ? money(monthlyBalance, data.currency) : "Sem movimentos este mês"} detail={loading ? "Preparando seus dados locais" : "Contas, cartões, metas e dívidas"} onPress={() => router.push("/finance")} />
          <PillarCard wide={widePillars} tone="routine" icon="heart-pulse" title="Hábitos & Saúde" metric={loading ? "Carregando" : plannedHabits.length ? `${doneToday}/${plannedHabits.length} rotinas` : `${data.healthLogs.filter((log) => log.date === today).length} registros de saúde`} detail={loading ? "Preparando seus dados locais" : "Check-ins, água e atividades do dia"} onPress={() => router.push("/habits")} />
          <PillarCard wide={widePillars} tone="tasks" icon="checkbox-marked-circle-outline" title="Tarefas e Estudos" metric={loading ? "Carregando" : tasksDue ? `${tasksDue} para hoje ou atrasadas` : `${openTasks.length} em aberto`} detail={loading ? "Preparando seus dados locais" : "Prioridades, provas e Pomodoro"} onPress={() => router.push("/tasks")} />
        </View>
      </View>
      </> : null}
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


function RangeSwitch({ range, onChange }: { range: "Semana" | "Mês"; onChange: (r: "Semana" | "Mês") => void }) {
  const [x] = React.useState(() => new Animated.Value(range === "Mês" ? 1 : 0));
  React.useEffect(() => { Animated.spring(x, { toValue: range === "Mês" ? 1 : 0, friction: 7, tension: 180, useNativeDriver: false }).start(); }, [range, x]);
  return <View style={[rangePill, { position: "relative" }]}>
    <Animated.View pointerEvents="none" style={{ position: "absolute", top: 3, bottom: 3, left: 3, width: 76, borderRadius: 999, backgroundColor: C.green, transform: [{ translateX: x.interpolate({ inputRange: [0, 1], outputRange: [0, 76] }) }] }} />
    {(["Semana", "Mês"] as const).map((r) => <Pressable key={r} onPress={() => onChange(r)} accessibilityRole="radio" accessibilityState={{ selected: range === r }} style={[rangeBtn, { width: 76, alignItems: "center" }]}><Text style={[rangeText, range === r ? { color: "#FFFFFF" } : null]}>{r}</Text></Pressable>)}
  </View>;
}

function TaskRow({ title, detail, onComplete }: { title: string; detail: string; onComplete: () => void }) {
  const [leaving, setLeaving] = React.useState(false);
  const [v] = React.useState(() => new Animated.Value(0));
  const complete = () => {
    if (leaving) return;
    setLeaving(true);
    Animated.timing(v, { toValue: 1, duration: 480, easing: Easing.bezier(0.22, 1, 0.36, 1), useNativeDriver: false }).start(() => onComplete());
  };
  return <Animated.View style={[dueRow, { opacity: v.interpolate({ inputRange: [0, 0.7, 1], outputRange: [1, 1, 0] }), transform: [{ translateX: v.interpolate({ inputRange: [0, 1], outputRange: [0, 64] }) }] }]}>
    <View style={{ flex: 1, minWidth: 0 }}><Text numberOfLines={1} style={[pillarTitle, leaving ? { textDecorationLine: "line-through", color: C.muted } : null]}>{title}</Text><Text style={pillarDetail}>{detail}</Text></View>
    <Pressable onPress={complete} accessibilityRole="button" accessibilityLabel={`Concluir ${title}`} style={({ pressed }) => [checkBox, leaving ? { backgroundColor: C.success, borderColor: C.success } : null, { transform: [{ scale: pressed ? 0.88 : 1 }] }]}>{leaving ? <CheckDraw active /> : null}</Pressable>
  </Animated.View>;
}

function EvolutionChart({ points, currency, range }: { points: { label: string; value: number }[]; currency: string; range: string }) {
  const W = 640, H = 190, PAD = 14;
  const [selected, setSelected] = React.useState<number | null>(null);
  const draw = useDrawProgress([range, points.length], 1050);
  const values = points.map((p) => p.value);
  const min = Math.min(0, ...values), max = Math.max(0, ...values);
  const span = max - min || 1;
  const x = (i: number) => PAD + (i / Math.max(1, points.length - 1)) * (W - PAD * 2);
  const y = (v: number) => H - 26 - ((v - min) / span) * (H - 56);
  const line = points.map((p, i) => `${x(i)},${y(p.value)}`).join(" ");
  const area = `M ${x(0)},${y(points[0]?.value ?? 0)} ` + points.map((p, i) => `L ${x(i)},${y(p.value)}`).join(" ") + ` L ${x(points.length - 1)},${H - 26} L ${x(0)},${H - 26} Z`;
  let length = 0;
  for (let i = 1; i < points.length; i++) length += Math.hypot(x(i) - x(i - 1), y(points[i].value) - y(points[i - 1].value));
  const last = points[points.length - 1];
  const sel = selected !== null ? points[selected] : null;
  const shownValue = sel ? sel.value : (last?.value ?? 0);
  return <View>
    <Svg width="100%" height={190} viewBox={`0 0 ${W} ${H}`} accessibilityLabel={`Evolução do saldo: ${money(last?.value ?? 0, currency)}. Toque nos pontos para ver cada dia.`}>
      <Defs><SvgGradient id="evo" x1="0" y1="0" x2="1" y2="0"><Stop offset="0" stopColor={C.green} /><Stop offset="1" stopColor={C.green} /></SvgGradient><SvgGradient id="evoArea" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={C.green} stopOpacity="0.16" /><Stop offset="1" stopColor={C.green} stopOpacity="0.02" /></SvgGradient></Defs>
      {[0.25, 0.5, 0.75].map((f) => <Polyline key={f} points={`${PAD},${H * f} ${W - PAD},${H * f}`} stroke={C.line} strokeWidth="1" />)}
      <Path d={area} fill="url(#evoArea)" opacity={draw} />
      <Polyline points={line} fill="none" stroke="url(#evo)" strokeWidth="4" strokeLinejoin="round" strokeLinecap="round" strokeDasharray={length} strokeDashoffset={length * (1 - draw)} />
      {sel && selected !== null ? <Polyline points={`${x(selected)},18 ${x(selected)},${H - 26}`} stroke={C.green} strokeWidth="1.6" strokeDasharray="5 5" opacity={0.75} /> : null}
      {points.map((p, i) => {
        const isSel = i === selected;
        const show = isSel || i % Math.ceil(points.length / 7) === 0 || i === points.length - 1;
        if (!show) return null;
        const r = (isSel ? 9 : i === points.length - 1 ? 6.5 : 4) * Math.min(1, draw * 1.4);
        return <Circle key={i} cx={x(i)} cy={y(p.value)} r={r} fill={isSel || i === points.length - 1 ? C.green : "#FFFFFF"} stroke={C.green} strokeWidth="2.5" />;
      })}
    </Svg>
    <View style={{ position: "absolute", left: 0, right: 0, top: 0, height: 190, flexDirection: "row" }}>
      {points.map((p, i) => <Pressable key={i} accessibilityRole="button" accessibilityLabel={`${range === "Semana" ? "Dia" : "Dia"} ${p.label}: saldo ${money(p.value, currency)}`} onPressIn={() => setSelected(i)} onHoverIn={() => setSelected(i)} style={{ flex: 1 }} />)}
    </View>
    <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
      {points.filter((_, i) => i % Math.ceil(points.length / 7) === 0 || i === points.length - 1).map((p, i) => <Text key={i} style={{ color: C.muted, fontFamily: SANS, fontSize: 11, fontWeight: "700" }}>{p.label}</Text>)}
    </View>
    <Text style={{ color: C.muted, fontFamily: SANS, fontSize: 12, marginTop: 6 }}>{sel ? `Ponto selecionado · ` : "● Saldo acumulado · "}<Text style={{ color: C.greenDark, fontWeight: "800" }}>{money(shownValue, currency)}</Text>{sel ? " · toque em outro ponto" : " · toque no gráfico para explorar"}</Text>
  </View>;
}

function CalendarCard({ now, items, currency }: { now: Date; items: { key: string; title: string; days: number; amount: number }[]; currency: string }) {
  const year = now.getFullYear(), month = now.getMonth();
  const first = new Date(year, month, 1).getDay();
  const total = new Date(year, month + 1, 0).getDate();
  const cells: (number | null)[] = [...Array.from({ length: first }, () => null), ...Array.from({ length: total }, (_, i) => i + 1)];
  const monthName = now.toLocaleDateString("pt-BR", { month: "long" });
  const [selected, setSelected] = React.useState(now.getDate());
  const dueOn = (day: number) => items.filter((i) => { const dt = new Date(now); dt.setDate(dt.getDate() + i.days); return dt.getDate() === day && dt.getMonth() === month && dt.getFullYear() === year; });
  const selectedItems = dueOn(selected);
  return <Card style={{ flex: 1, gap: 10 }}>
    <View><Text style={pillarTitle}>Calendário — {monthName}</Text><Text style={pillarDetail}>Toque num dia para ver os vencimentos · ponto laranja = conta</Text></View>
    <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
      {["D", "S", "T", "Q", "Q", "S", "S"].map((d, i) => <Text key={i} style={{ width: "14.28%", textAlign: "center", color: C.muted, fontFamily: SANS, fontSize: 11, fontWeight: "800", paddingVertical: 4 }}>{d}</Text>)}
      {cells.map((day, i) => {
        const isToday = day === now.getDate();
        const isSel = day === selected;
        const hasDue = day !== null && dueOn(day).length > 0;
        if (day === null) return <View key={i} style={{ width: "14.28%", height: 45 }} />;
        return <Pressable key={i} onPress={() => setSelected(day)} accessibilityRole="button" accessibilityState={{ selected: isSel }} accessibilityLabel={`Dia ${day}${isToday ? ", hoje" : ""}${hasDue ? ", com vencimento" : ""}`} style={({ pressed }) => [{ width: "14.28%", alignItems: "center", paddingVertical: 3, transform: [{ scale: pressed ? 0.86 : 1 }] }]}>
          <Pop active={isSel}><View style={{ width: 36, height: 36, borderRadius: 13, alignItems: "center", justifyContent: "center", backgroundColor: isSel ? C.green : isToday ? C.sunSoft : "#F1EEE2", borderWidth: isToday && !isSel ? 2 : 0, borderColor: C.sun }}>
            <Text style={{ color: isSel ? "#FFFFFF" : C.inkSoft, fontFamily: SANS, fontSize: 12, fontWeight: isSel || isToday ? "800" : "600" }}>{day}</Text>
          </View></Pop>
          {hasDue ? <View style={{ width: 5, height: 5, borderRadius: 3, backgroundColor: "#E08A00", marginTop: 2 }} /> : <View style={{ height: 7 }} />}
        </Pressable>;
      })}
    </View>
    <Rise key={selected} from={10} delay={0}>
      <View style={{ backgroundColor: C.greenSoft, borderRadius: 14, padding: 12, gap: 4 }}>
        <Text style={[pillarTitle, { fontSize: 13 }]}>Dia {selected}{selected === now.getDate() ? " · hoje" : ""}</Text>
        {selectedItems.length ? selectedItems.map((i) => <Text key={i.key} style={pillarDetail}>• {i.title} — {money(i.amount, currency)}</Text>) : <Text style={pillarDetail}>Nada vence neste dia.</Text>}
      </View>
    </Rise>
  </Card>;
}

function ProgressBar({ value, max }: { value: number; max: number }) {
  return <AnimatedProgress value={value} max={max} color={C.green} track={C.line} />;
}

function PillarCard({ icon, title, metric, detail, onPress, wide, tone = "routine" }: { icon: React.ComponentProps<typeof MaterialCommunityIcons>["name"]; title: string; metric: string; detail: string; onPress: () => void; wide?: boolean; tone?: "notes" | "money" | "routine" | "tasks" }) {
  const tones = { notes: { bg: "#E9EDF7", color: "#43557E" }, money: { bg: C.blueSoft, color: C.blueDark }, routine: { bg: C.successSoft, color: C.successDark }, tasks: { bg: C.amberSoft, color: C.amberText } } as const;
  return <View style={{ width: wide ? "48.8%" : "100%" }}><Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`${title}. ${metric}. ${detail}`} style={({ pressed }) => [{ opacity: pressed ? 0.9 : 1, transform: [{ scale: pressed ? 0.98 : 1 }] }]}>
    <Card style={{ minHeight: 112, flexDirection: "row", alignItems: "center", gap: 12, padding: 16 }}>
      <View style={[pillarIcon, { backgroundColor: tones[tone].bg }]}><MaterialCommunityIcons name={icon} size={21} color={tones[tone].color} /></View>
      <View style={{ flex: 1, gap: 3 }}><Text style={pillarTitle}>{title}</Text><Text style={pillarMetric}>{metric}</Text><Text style={pillarDetail}>{detail}</Text></View>
      <MaterialCommunityIcons name="chevron-right" size={20} color={C.muted} />
    </Card>
  </Pressable></View>;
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
const kpiValue = { color: C.ink, fontFamily: SANS, fontSize: 27, lineHeight: 32, fontWeight: "800" as const, letterSpacing: -0.8 };
const rangePill = { flexDirection: "row" as const, backgroundColor: "#EFECE1", borderRadius: 999, padding: 3 };
const rangeBtn = { paddingHorizontal: 14, minHeight: 44, justifyContent: "center" as const, borderRadius: 999 };
const rangeText = { color: C.muted, fontFamily: SANS, fontSize: 12, fontWeight: "800" as const };
const dueRow = { flexDirection: "row" as const, alignItems: "center" as const, gap: 12, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: C.line };
const duePill = { backgroundColor: C.amberSoft, borderRadius: 999, paddingHorizontal: 9, paddingVertical: 4 };
const duePillText = { color: "#B54708", fontFamily: SANS, fontSize: 11, fontWeight: "800" as const };
const checkBox = { width: 40, height: 40, borderRadius: 13, borderWidth: 2, borderColor: C.line, backgroundColor: "#F7F4EA", alignItems: "center" as const, justifyContent: "center" as const };
const pillarTitle = { color: C.ink, fontFamily: SANS, fontSize: 15, fontWeight: "800" as const, letterSpacing: -0.2 };
const pillarMetric = { color: C.greenDark, fontFamily: SANS, fontSize: 15, fontWeight: "800" as const };
const pillarDetail = { color: C.muted, fontFamily: SANS, fontSize: 12, lineHeight: 17 };
const captureRow = { minHeight: 68, flexDirection: "row" as const, alignItems: "center" as const, gap: 12, paddingHorizontal: 5, borderBottomWidth: 1, borderBottomColor: C.line };
const heroValue = { color: "#FFFFFF", fontFamily: SANS, fontSize: 38, lineHeight: 44, fontWeight: "800" as const, letterSpacing: -1.1 };
const todayRow = { flexDirection: "row" as const, alignItems: "center" as const, gap: 12, backgroundColor: C.surface, borderWidth: 1, borderColor: C.line, borderRadius: 19, paddingHorizontal: 14, paddingVertical: 13, shadowColor: C.shadow, shadowOpacity: 0.04, shadowRadius: 14, shadowOffset: { width: 0, height: 5 }, elevation: 1 };
const todayIcon = { width: 40, height: 40, borderRadius: 14, alignItems: "center" as const, justifyContent: "center" as const };
const smallBtn = { backgroundColor: C.green, borderRadius: 999, paddingHorizontal: 16, minHeight: 44, justifyContent: "center" as const };
const smallBtnText = { color: "#FFFFFF", fontFamily: SANS, fontSize: 12, fontWeight: "800" as const };
const demoBanner = { flexDirection: "row" as const, alignItems: "center" as const, gap: 9, backgroundColor: C.amberSoft, borderRadius: 14, padding: 12, minHeight: 48 };
const nudge = { flexDirection: "row" as const, gap: 11, alignItems: "flex-start" as const, backgroundColor: C.blueSoft, borderRadius: 16, padding: 13 };
const stepRow = { flexDirection: "row" as const, alignItems: "center" as const, gap: 10, paddingVertical: 7 };
const streakPill = { flexDirection: "row" as const, alignItems: "center" as const, gap: 4, paddingHorizontal: 9, paddingVertical: 4, borderRadius: 999, backgroundColor: "#FCEBDD" };
const streakText = { color: "#8A3F12", fontFamily: SANS, fontSize: 11, fontWeight: "800" as const };
const brainRow = { flexDirection: "row" as const, alignItems: "center" as const, gap: 12, padding: 16, borderRadius: 20, borderWidth: 1, borderColor: "transparent", backgroundColor: C.greenSoft };

const priorityCard = { flexDirection: "row" as const, alignItems: "center" as const, gap: 13, backgroundColor: C.surface, borderWidth: 1, borderColor: C.line, borderLeftWidth: 5, borderLeftColor: C.sun, borderRadius: 20, padding: 16 };
const priorityIcon = { width: 46, height: 46, borderRadius: 15, backgroundColor: C.sunSoft, alignItems: "center" as const, justifyContent: "center" as const };
const priorityEyebrow = { color: C.amberText, fontFamily: SANS, fontSize: 10.5, fontWeight: "800" as const, letterSpacing: 1.1 };
const priorityTitle = { color: C.ink, fontFamily: SANS, fontSize: 17, fontWeight: "800" as const, letterSpacing: -0.3 };
const priorityAction = { color: C.greenDark, fontFamily: SANS, fontSize: 13, fontWeight: "800" as const };
const moreToggle = { minHeight: 52, flexDirection: "row" as const, alignItems: "center" as const, justifyContent: "center" as const, gap: 8, borderRadius: 16, borderWidth: 1, borderColor: C.line, backgroundColor: C.surface, paddingHorizontal: 16 };
const moreToggleText = { color: C.greenDark, fontFamily: SANS, fontSize: 14, fontWeight: "800" as const };

const topBrand = { color: C.ink, fontFamily: SANS, fontSize: 19, fontWeight: "800" as const, letterSpacing: -0.5 };
const topDate = { color: C.muted, fontFamily: SANS, fontSize: 12, fontWeight: "600" as const };
const stageLayer = { position: "absolute" as const, left: 6, right: 6, top: 0, bottom: 0, borderRadius: 32 };
const stage = { backgroundColor: C.stage, borderRadius: 32, padding: 24, gap: 12, shadowColor: "#000000", shadowOpacity: 0.25, shadowRadius: 24, shadowOffset: { width: 0, height: 12 }, elevation: 8 };
const stageEyebrow = { color: C.sun, fontFamily: SANS, fontSize: 11, fontWeight: "800" as const, letterSpacing: 1.3 };
const stageTitle = { color: "#FFFFFF", fontFamily: SANS, fontSize: 32, lineHeight: 37, fontWeight: "800" as const, letterSpacing: -0.9 };
const stageDivider = { height: 1, backgroundColor: C.stageLine, marginVertical: 2 };
const stageLabel = { color: "rgba(255,255,255,0.55)", fontFamily: SANS, fontSize: 10.5, fontWeight: "800" as const, letterSpacing: 1.2 };
const stageBalance = { color: "#FFFFFF", fontFamily: SANS, fontSize: 42, lineHeight: 48, fontWeight: "800" as const, letterSpacing: -1.4 };
const stageTicker = { color: "rgba(255,255,255,0.72)", fontFamily: SANS, fontSize: 13, fontWeight: "600" as const };
const stageTrack = { height: 8, borderRadius: 4, backgroundColor: C.stageSoft, overflow: "hidden" as const };
const stageFill = { height: 8, borderRadius: 4, backgroundColor: C.sun };
const stageHint = { color: "rgba(255,255,255,0.6)", fontFamily: SANS, fontSize: 12, fontWeight: "600" as const };
const stageCta = { flex: 1.3, minHeight: 52, borderRadius: 17, backgroundColor: C.sun, flexDirection: "row" as const, alignItems: "center" as const, justifyContent: "center" as const, gap: 8 };
const stageCtaText = { color: C.stage, fontFamily: SANS, fontSize: 15, fontWeight: "800" as const };
const stageGhost = { flex: 1, minHeight: 52, borderRadius: 17, borderWidth: 1.5, borderColor: C.stageLine, flexDirection: "row" as const, alignItems: "center" as const, justifyContent: "center" as const, gap: 8 };
const stageGhostText = { color: "#FFFFFF", fontFamily: SANS, fontSize: 15, fontWeight: "800" as const };
const sceneChip = { paddingHorizontal: 15, minHeight: 44, justifyContent: "center" as const, borderRadius: 999, backgroundColor: C.surface, borderWidth: 1, borderColor: C.line };
const sceneLink = { minHeight: 44, justifyContent: "center" as const, alignSelf: "flex-start" as const };
const sceneChipText = { color: C.inkSoft, fontFamily: SANS, fontSize: 13, fontWeight: "800" as const };
const sceneCard = { backgroundColor: C.surface, borderRadius: 28, borderWidth: 1, borderColor: C.line, padding: 18, gap: 10, minHeight: 330, shadowColor: C.shadow, shadowOpacity: 0.07, shadowRadius: 16, shadowOffset: { width: 0, height: 7 }, elevation: 2 };
