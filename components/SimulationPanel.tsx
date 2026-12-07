import React, { useMemo, useState } from "react";
import { Pressable, Switch, Text, View } from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { AppModal, Card, ChoiceChips, EmptyState, Field, IconButton, PrimaryButton, SectionTitle } from "@/components/app-ui";
import { useAppData } from "@/lib/app-data";
import { C, SANS, SERIF } from "@/lib/design";
import { addMonths, monthKey, monthLabel } from "@/lib/finance-extra";
import { createId, money, parseAmount } from "@/lib/format";
import { refreshLocalNotifications } from "@/lib/local-notifications";
import { MAX_SIM_ITEMS, MAX_SIM_MONTHS, perMonthFromTotal, projectSimulation, simItemToTransactions, type BaseMode, type SimItem, type SimKind } from "@/lib/simulation";

type Icon = React.ComponentProps<typeof MaterialCommunityIcons>["name"];
type Preset = { id: string; label: string; icon: Icon; kind: SimKind; name: string; months: number; total?: boolean };
const PRESETS: Preset[] = [
  { id: "parcela", label: "Compra parcelada", icon: "credit-card-outline", kind: "expense", name: "Compra parcelada", months: 10, total: true },
  { id: "gasto", label: "Novo gasto por mês", icon: "calendar-sync-outline", kind: "expense", name: "Novo gasto", months: 12 },
  { id: "renda", label: "Renda extra", icon: "cash-plus", kind: "income", name: "Renda extra", months: 6 },
  { id: "guardar", label: "Guardar dinheiro", icon: "piggy-bank-outline", kind: "expense", name: "Guardar", months: 12 },
];

const signed = (value: number, currency: string) => `${value > 0 ? "+" : value < 0 ? "−" : ""}${money(Math.abs(value), currency)}`;
const MONTHS_SHOWN = 6;

/** Simulação "e se…": monta um cenário com gastos e entradas futuros e mostra como ficam os próximos meses, sem tocar nos movimentos reais. */
export function SimulationPanel({ onToast }: { onToast: (message: string) => void }) {
  const { data, updateData } = useAppData();
  const currentMonth = monthKey();
  const [from, setFrom] = useState(currentMonth);
  const [mode, setMode] = useState<BaseMode>("average");
  const [form, setForm] = useState<{ item: SimItem | null; preset: Preset | null } | null>(null);
  const [launching, setLaunching] = useState<SimItem | null>(null);
  const items = data.simulation;
  const activeCount = items.filter((item) => item.active).length;

  const rows = useMemo(() => projectSimulation({ transactions: data.transactions, recurringBills: data.recurringBills, items, mode, fromMonth: from, count: MONTHS_SHOWN, currentMonth }), [data.transactions, data.recurringBills, items, mode, from, currentMonth]);
  const totalBase = rows.reduce((s, r) => s + r.baseBalance, 0);
  const totalNew = rows.reduce((s, r) => s + r.balance, 0);
  const totalDiff = totalNew - totalBase;
  const negative = rows.filter((r) => r.balance < 0);
  const worst = negative.length ? negative.reduce((a, b) => (b.balance < a.balance ? b : a)) : null;
  const hasSim = activeCount > 0;
  const cur = data.currency;

  const save = (item: SimItem) => {
    updateData((c) => ({ ...c, simulation: c.simulation.some((x) => x.id === item.id) ? c.simulation.map((x) => (x.id === item.id ? item : x)) : [...c.simulation, item] }));
    setForm(null);
    onToast("Simulação salva. Nada real mudou.");
  };
  const toggle = (id: string, active: boolean) => updateData((c) => ({ ...c, simulation: c.simulation.map((x) => (x.id === id ? { ...x, active } : x)) }));
  const remove = (id: string) => { updateData((c) => ({ ...c, simulation: c.simulation.filter((x) => x.id !== id) })); onToast("Tirado da simulação."); };
  const openNew = (preset: Preset | null) => {
    if (items.length >= MAX_SIM_ITEMS) { onToast(`O cenário aceita até ${MAX_SIM_ITEMS} itens. Apague algum para adicionar outro.`); return; }
    setForm({ item: null, preset });
  };
  const launch = () => {
    if (!launching) return;
    const created = simItemToTransactions(launching);
    const updated = { ...data, transactions: [...created, ...data.transactions], simulation: data.simulation.filter((x) => x.id !== launching.id) };
    updateData(() => updated);
    void refreshLocalNotifications(updated);
    onToast(`${created.length} ${created.length === 1 ? "movimento lançado" : "movimentos lançados"} em Finanças.`);
    setLaunching(null);
  };

  return (
    <View style={{ gap: 16 }}>
      <Card style={{ gap: 6 }}>
        <Text accessibilityRole="header" style={{ color: C.ink, fontFamily: SERIF, fontSize: 21, fontWeight: "700" }}>E se…?</Text>
        <Text style={muted}>Teste um gasto ou uma entrada nos próximos meses e veja como fica a sua sobra. Nada aqui muda os seus movimentos de verdade.</Text>
      </Card>

      <View style={{ gap: 10 }}>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
          <IconButton name="chevron-left" label="Meses anteriores" tone="soft" onPress={() => setFrom((m) => addMonths(m, -1))} />
          <View style={{ alignItems: "center" }}>
            <Text style={tiny}>PROJEÇÃO A PARTIR DE</Text>
            <Text accessibilityLiveRegion="polite" style={{ color: C.ink, fontFamily: SANS, fontSize: 17, fontWeight: "800" }}>{monthLabel(from)}</Text>
          </View>
          <IconButton name="chevron-right" label="Próximos meses" tone="soft" onPress={() => setFrom((m) => addMonths(m, 1))} />
        </View>
        <ChoiceChips values={["Média dos últimos meses", "Só o que está registrado"]} selected={mode === "average" ? "Média dos últimos meses" : "Só o que está registrado"} onSelect={(v) => setMode(v === "Média dos últimos meses" ? "average" : "registered")} />
        <Text style={muted}>{mode === "average" ? "Meses que ainda não têm movimentos usam a média dos seus últimos 3 meses. Se o mês já tem movimentos, vale o maior entre o registrado e a média." : "Conta só o que você já registrou, mais as contas fixas que ainda não foram pagas."}</Text>
      </View>

      <Card style={{ backgroundColor: C.greenDeep, borderColor: C.greenDeep, gap: 8, padding: 18 }}>
        <Text style={cardLabel}>{`SOBRA NOS PRÓXIMOS ${MONTHS_SHOWN} MESES`}</Text>
        <Text accessibilityLabel={`Sobra nos próximos ${MONTHS_SHOWN} meses: ${money(totalNew, cur)}`} style={cardValue}>{money(totalNew, cur)}</Text>
        {hasSim ? <View style={{ flexDirection: "row", gap: 10 }}>
          <View style={cardBox}><Text style={cardBoxLabel}>Sem a simulação</Text><Text style={cardBoxValue}>{money(totalBase, cur)}</Text></View>
          <View style={cardBox}><Text style={cardBoxLabel}>A simulação muda</Text><Text style={cardBoxValue}>{signed(totalDiff, cur)}</Text></View>
        </View> : <Text style={[cardBoxLabel, { lineHeight: 18 }]}>Ainda sem simulação: este é o seu cenário de hoje. Adicione um “e se” abaixo para comparar.</Text>}
      </Card>

      {worst ? <View style={warnBox} accessibilityRole="alert">
        <MaterialCommunityIcons name="alert-outline" size={20} color={C.coralText} />
        <Text style={{ flex: 1, color: C.ink, fontFamily: SANS, fontSize: 13, lineHeight: 19 }}>
          <Text style={{ fontWeight: "800", color: C.coralText }}>Atenção: </Text>
          {negative.length === 1 ? `em ${monthLabel(worst.month)} a conta fecha negativa (${money(worst.balance, cur)}).` : `${negative.length} meses fecham negativos. O pior é ${monthLabel(worst.month)} (${money(worst.balance, cur)}).`}
        </Text>
      </View> : null}

      <View style={{ gap: 10 }}>
        <SectionTitle title="Mês a mês" />
        {rows.map((r) => (
          <View key={r.month} style={rowCard} accessibilityLabel={`${monthLabel(r.month)}: sobra ${money(r.balance, cur)}${hasSim ? `, antes da simulação ${money(r.baseBalance, cur)}` : ""}${r.estimated ? ", com estimativa" : ""}`}>
            <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
              <Text style={rowMonth}>{monthLabel(r.month)}</Text>
              <Text style={tiny}>{`Entra ${money(r.income, cur)}`}</Text><Text style={tiny}>{`Sai ${money(r.expense, cur)}`}</Text>
              {r.estimated ? <Text style={[tiny, { color: C.blueText }]}>com estimativa</Text> : null}
            </View>
            <View style={{ alignItems: "flex-end", gap: 2 }}>
              <Text style={[rowBalance, { color: r.balance < 0 ? C.coralText : C.greenDark }]}>{money(r.balance, cur)}</Text>
              {hasSim ? <Text style={tiny}>{`antes ${money(r.baseBalance, cur)}`}</Text> : null}
              {hasSim && r.diff !== 0 ? <Text style={[tiny, { fontWeight: "800", color: r.diff < 0 ? C.coralText : C.greenDark }]}>{signed(r.diff, cur)}</Text> : null}
            </View>
          </View>
        ))}
      </View>

      <View style={{ gap: 10 }}>
        <SectionTitle title="Seu cenário" />
        {items.length ? items.map((item) => (
          <View key={item.id} style={[rowCard, { flexDirection: "column", alignItems: "stretch", gap: 8, opacity: item.active ? 1 : 0.65 }]}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
              <View style={[itemIcon, { backgroundColor: item.kind === "income" ? C.greenSoft : C.blueSoft }]}><MaterialCommunityIcons name={item.kind === "income" ? "arrow-bottom-left" : "arrow-top-right"} size={19} color={item.kind === "income" ? C.greenDark : C.blueText} /></View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text numberOfLines={1} style={rowMonth}>{item.label}</Text>
                <Text style={tiny}>{`${item.kind === "income" ? "+" : "−"}${money(item.amount, cur)} por mês · ${item.months} ${item.months === 1 ? "mês" : "meses"} · desde ${monthLabel(item.startMonth)}`}</Text>
              </View>
              <Switch value={item.active} onValueChange={(v) => toggle(item.id, v)} accessibilityLabel={`${item.label}: ${item.active ? "no cenário" : "fora do cenário"}`} trackColor={{ true: C.green, false: C.line }} />
            </View>
            <View style={{ flexDirection: "row", gap: 16, flexWrap: "wrap" }}>
              <Pressable onPress={() => setForm({ item, preset: null })} accessibilityRole="button" accessibilityLabel={`Editar ${item.label}`}><Text style={link}>Editar</Text></Pressable>
              <Pressable onPress={() => setLaunching(item)} accessibilityRole="button" accessibilityLabel={`Lançar ${item.label} em Finanças`}><Text style={link}>Lançar em Finanças</Text></Pressable>
              <Pressable onPress={() => remove(item.id)} accessibilityRole="button" accessibilityLabel={`Tirar ${item.label} da simulação`}><Text style={[link, { color: C.coralText }]}>Tirar</Text></Pressable>
            </View>
          </View>
        )) : <Card><EmptyState icon="flask-outline" title="Nenhum “e se” ainda" description="Escolha um exemplo abaixo, por exemplo parcelar um celular ou ganhar uma renda extra, e veja o que muda." /></Card>}
        <Text style={tiny}>Toque num exemplo para começar:</Text>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {PRESETS.map((preset) => (
            <Pressable key={preset.id} onPress={() => openNew(preset)} accessibilityRole="button" accessibilityLabel={`Adicionar: ${preset.label}`} style={presetBtn}>
              <MaterialCommunityIcons name={preset.icon} size={18} color={C.greenDark} />
              <Text style={presetText}>{preset.label}</Text>
            </Pressable>
          ))}
        </View>
        <PrimaryButton title="Adicionar outro “e se”" icon="plus" tone="light" onPress={() => openNew(null)} />
      </View>

      {form ? <SimForm initial={form.item} preset={form.preset} defaultMonth={addMonths(currentMonth, 1)} currency={cur} onClose={() => setForm(null)} onSave={save} /> : null}
      <AppModal visible={Boolean(launching)} title="Lançar em Finanças?" subtitle={launching?.label} onClose={() => setLaunching(null)}
        footer={<View style={{ gap: 9 }}><PrimaryButton title="Cancelar" tone="light" onPress={() => setLaunching(null)} /><PrimaryButton title="Lançar movimentos" icon="check" onPress={launch} /></View>}>
        {launching ? <Text style={[muted, { fontSize: 14, lineHeight: 21 }]}>{`Vamos criar ${launching.months} ${launching.months === 1 ? "movimento" : "movimentos"} de ${money(launching.amount, cur)}, um por mês, a partir de ${monthLabel(launching.startMonth)}, no dia de hoje. ${launching.kind === "expense" ? "As despesas entram como pendentes. " : ""}Este item sai da simulação para não contar duas vezes.`}</Text> : null}
      </AppModal>
    </View>
  );
}

function SimForm({ initial, preset, defaultMonth, currency, onClose, onSave }: { initial: SimItem | null; preset: Preset | null; defaultMonth: string; currency: string; onClose: () => void; onSave: (item: SimItem) => void }) {
  const [kind, setKind] = useState<SimKind>(initial?.kind ?? preset?.kind ?? "expense");
  const [label, setLabel] = useState(initial?.label ?? preset?.name ?? "");
  const [amountText, setAmountText] = useState(initial ? String(initial.amount).replace(".", ",") : "");
  const [asTotal, setAsTotal] = useState(!initial && Boolean(preset?.total));
  const [start, setStart] = useState(initial?.startMonth ?? defaultMonth);
  const [monthsText, setMonthsText] = useState(String(initial?.months ?? preset?.months ?? 1));
  const [error, setError] = useState("");

  const months = Math.min(MAX_SIM_MONTHS, Math.max(1, Math.round(Number(monthsText) || 0)));
  const typed = parseAmount(amountText);
  const valid = Number.isFinite(typed) && typed > 0;
  const perMonth = valid ? (asTotal ? perMonthFromTotal(typed, months) : typed) : 0;

  const submit = () => {
    if (!valid) { setError("Escreva um valor maior que zero."); return; }
    if (!Number(monthsText) || Number(monthsText) < 1) { setError("Escreva por quantos meses (pelo menos 1)."); return; }
    onSave({ id: initial?.id ?? createId(), kind, label: label.trim().slice(0, 60) || (kind === "expense" ? "Gasto" : "Entrada"), amount: perMonth, startMonth: start, months, active: initial?.active ?? true });
  };

  return (
    <AppModal visible title={initial ? "Editar “e se”" : "Novo “e se”"} subtitle="Só entra na simulação. Não vira movimento real." onClose={onClose} footer={<PrimaryButton title="Salvar na simulação" icon="check" onPress={submit} />}>
      <View style={{ gap: 8 }}>
        <Text style={fieldLabel}>O que é?</Text>
        <ChoiceChips values={["Gasto", "Entrada"]} selected={kind === "expense" ? "Gasto" : "Entrada"} onSelect={(v) => setKind(v === "Gasto" ? "expense" : "income")} />
      </View>
      <Field label="Nome" value={label} onChangeText={setLabel} placeholder={kind === "expense" ? "Ex.: Celular novo" : "Ex.: Aumento de salário"} maxLength={60} />
      <View style={{ gap: 8 }}>
        <Text style={fieldLabel}>O valor é…</Text>
        <ChoiceChips values={["Por mês", "Total (divide pelos meses)"]} selected={asTotal ? "Total (divide pelos meses)" : "Por mês"} onSelect={(v) => setAsTotal(v !== "Por mês")} />
      </View>
      <Field label={asTotal ? "Valor total" : "Valor por mês"} value={amountText} onChangeText={(v) => { setAmountText(v); setError(""); }} keyboardType="decimal-pad" placeholder="0,00" error={error && !valid ? error : undefined} />
      <View style={{ gap: 8 }}>
        <Text style={fieldLabel}>Começa em</Text>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
          <IconButton name="chevron-left" label="Mês anterior" tone="soft" onPress={() => setStart((m) => addMonths(m, -1))} />
          <Text accessibilityLiveRegion="polite" style={{ color: C.ink, fontFamily: SANS, fontSize: 17, fontWeight: "800" }}>{monthLabel(start)}</Text>
          <IconButton name="chevron-right" label="Próximo mês" tone="soft" onPress={() => setStart((m) => addMonths(m, 1))} />
        </View>
      </View>
      <Field label="Por quantos meses" value={monthsText} onChangeText={(v) => { setMonthsText(v.replace(/\D/g, "").slice(0, 3)); setError(""); }} keyboardType="number-pad" placeholder="1" error={error && !Number(monthsText) ? error : undefined} />
      <ChoiceChips values={["1", "3", "6", "12", "24"]} selected={monthsText} onSelect={setMonthsText} />
      {valid ? <View style={previewBox} accessibilityLiveRegion="polite"><Text style={previewLabel}>RESUMO</Text><Text style={previewText}>{`${kind === "expense" ? "−" : "+"}${money(perMonth, currency)} por mês durante ${months} ${months === 1 ? "mês" : "meses"}, desde ${monthLabel(start)}. Total: ${money(perMonth * months, currency)}.`}</Text></View> : null}
    </AppModal>
  );
}

const muted = { color: C.muted, fontFamily: SANS, fontSize: 13, lineHeight: 19 };
const tiny = { color: C.muted, fontFamily: SANS, fontSize: 12, lineHeight: 17 };
const fieldLabel = { color: C.ink, fontFamily: SANS, fontSize: 13, fontWeight: "700" as const };
const cardLabel = { color: "rgba(255,255,255,0.78)", fontFamily: SANS, fontSize: 11, fontWeight: "800" as const, letterSpacing: 1.2 };
const cardValue = { color: "#FFFFFF", fontFamily: SANS, fontSize: 32, fontWeight: "700" as const, letterSpacing: -0.8 };
const cardBox = { flex: 1, backgroundColor: "rgba(255,255,255,0.1)", borderRadius: 14, paddingHorizontal: 11, paddingVertical: 10, gap: 5 };
const cardBoxLabel = { color: "rgba(255,255,255,0.82)", fontFamily: SANS, fontSize: 11.5, fontWeight: "600" as const };
const cardBoxValue = { color: "#FFFFFF", fontFamily: SANS, fontSize: 14, fontWeight: "700" as const };
const warnBox = { flexDirection: "row" as const, alignItems: "flex-start" as const, gap: 10, backgroundColor: C.coralSoft, borderRadius: 14, padding: 13 };
const rowCard = { flexDirection: "row" as const, alignItems: "center" as const, gap: 12, backgroundColor: C.surface, borderRadius: 16, borderWidth: 1, borderColor: C.line, padding: 14 };
const rowMonth = { color: C.ink, fontFamily: SANS, fontSize: 15, fontWeight: "800" as const };
const rowBalance = { fontFamily: SANS, fontSize: 17, fontWeight: "800" as const, fontVariant: ["tabular-nums" as const] };
const itemIcon = { width: 38, height: 38, borderRadius: 13, alignItems: "center" as const, justifyContent: "center" as const };
const link = { color: C.green, fontFamily: SANS, fontSize: 13, fontWeight: "800" as const, paddingVertical: 4 };
const presetBtn = { minHeight: 44, flexDirection: "row" as const, alignItems: "center" as const, gap: 7, paddingHorizontal: 13, borderRadius: 14, backgroundColor: C.greenSoft };
const presetText = { color: C.greenDark, fontFamily: SANS, fontSize: 13, fontWeight: "700" as const };
const previewBox = { backgroundColor: C.blueSoft, borderRadius: 14, padding: 13, gap: 4 };
const previewLabel = { color: C.blueText, fontFamily: SANS, fontSize: 11, fontWeight: "800" as const, letterSpacing: 1 };
const previewText = { color: C.ink, fontFamily: SANS, fontSize: 14, fontWeight: "600" as const, lineHeight: 20 };
