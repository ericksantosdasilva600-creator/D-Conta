import React, { useMemo, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { AppModal, Card, Field, PrimaryButton } from "@/components/app-ui";
import { useAppData, type AppData, type Note, type Task } from "@/lib/app-data";
import type { Reminder } from "@/lib/reminders";
import { C, SANS } from "@/lib/design";
import { createId, displayDate, isValidDateKey, localDateKey, shiftDateKey } from "@/lib/format";
import { refreshLocalNotifications } from "@/lib/local-notifications";
import { planReschedule, splitDump, type BrainItem, type ItemKind } from "@/lib/segundo-cerebro";
import { toast } from "@/lib/toast";

const KINDS: { value: ItemKind; label: string; icon: React.ComponentProps<typeof MaterialCommunityIcons>["name"] }[] = [
  { value: "tarefa", label: "Tarefa", icon: "checkbox-marked-circle-outline" },
  { value: "compromisso", label: "Compromisso", icon: "calendar-clock" },
  { value: "anotacao", label: "Anotação", icon: "note-text-outline" },
];

/** Transforma os itens conferidos em registros do app. */
export function applyBrainItems(data: AppData, items: BrainItem[], today: string): AppData {
  const now = new Date().toISOString();
  const tasks: Task[] = []; const notes: Note[] = []; const reminders: Reminder[] = [];
  // Compromisso sem data: próxima hora cheia de hoje (9h de amanhã se já passou das 22h), para não nascer no passado.
  const nextHour = new Date().getHours() + 1;
  for (const raw of items) {
    const item = isValidDateKey(raw.date) ? raw : { ...raw, date: "" };
    if (item.kind === "anotacao") {
      notes.push({ id: createId(), title: item.title.length > 60 ? `${item.title.slice(0, 57)}…` : item.title, body: item.text, tags: ["segundo cérebro"], project: "", relatedTaskId: "", createdAt: now, updatedAt: now });
    } else if (item.kind === "compromisso") {
      reminders.push({ id: createId(), title: item.title, message: "Compromisso anotado no Segundo cérebro.", enabled: true, repeat: "once", date: item.date || (nextHour > 22 ? shiftDateKey(today, 1) : today), times: [item.time || (item.date || nextHour > 22 ? "09:00" : `${String(nextHour).padStart(2, "0")}:00`)], every: 1, weekdays: [], monthDay: 1, windowStart: "08:00", windowEnd: "22:00", endDate: "" });
    } else {
      tasks.push({ id: createId(), title: item.title, description: item.text === item.title ? "" : item.text, status: item.date ? "next" : "backlog", priority: "medium", dueDate: item.date, project: "", linkedBudgetId: "", remindAtDue: Boolean(item.date), createdAt: now, updatedAt: now });
    }
  }
  return { ...data, tasks: [...tasks, ...data.tasks], notes: [...notes, ...data.notes], reminders: [...reminders, ...data.reminders] };
}

/** "Despeje tudo": o texto vira tarefas, compromissos e anotações, com conferência antes de salvar. */
export function SecondBrainModal({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { data, updateData } = useAppData();
  const [text, setText] = useState("");
  const [items, setItems] = useState<BrainItem[] | null>(null);
  const today = localDateKey();
  const close = () => { setItems(null); onClose(); };
  const separate = () => { const list = splitDump(text, today); setItems(list.length ? list : null); if (!list.length) toast("Escreva pelo menos uma coisa."); };
  const setKind = (index: number, kind: ItemKind) => setItems((current) => current?.map((item, i) => i === index ? { ...item, kind, time: kind === "compromisso" ? (item.time || "09:00") : item.time } : item) ?? null);
  const remove = (index: number) => setItems((current) => { const next = current?.filter((_, i) => i !== index) ?? []; return next.length ? next : null; });
  const save = () => {
    if (!items?.length) return;
    const updated = applyBrainItems(data, items, today);
    updateData(() => updated);
    void refreshLocalNotifications(updated);
    const count = (k: ItemKind) => items.filter((i) => i.kind === k).length;
    const parts = [[count("tarefa"), "tarefa", "tarefas"], [count("compromisso"), "compromisso", "compromissos"], [count("anotacao"), "anotação", "anotações"]].filter(([n]) => Number(n) > 0).map(([n, one, many]) => `${n} ${Number(n) === 1 ? one : many}`);
    toast(`Salvo: ${parts.join(", ")}.`);
    setText(""); setItems(null); onClose();
  };
  const summary = useMemo(() => items ? KINDS.map((k) => `${items.filter((i) => i.kind === k.value).length} ${k.label.toLowerCase()}${items.filter((i) => i.kind === k.value).length === 1 ? "" : "s"}`).join(" · ") : "", [items]);

  return (
    <AppModal visible={visible} title="Segundo cérebro" subtitle={items ? `Confira e toque no tipo para trocar. ${summary}.` : "Despeje tudo o que está na cabeça, uma coisa por linha. O Dá Conta separa em tarefas, compromissos e anotações."} onClose={close}
      footer={items ? <View style={{ gap: 9 }}><PrimaryButton title="Salvar tudo" icon="check" onPress={save} /><PrimaryButton title="Voltar e editar" tone="light" onPress={() => setItems(null)} /></View> : <PrimaryButton title="Separar" icon="auto-fix" onPress={separate} disabled={!text.trim()} />}>
      {items ? <View style={{ gap: 9 }}>
        {items.map((item, index) => <Card key={`${index}-${item.text}`} style={{ padding: 12, gap: 8 }}>
          <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 8 }}>
            <Text style={[itemTitle, { flex: 1 }]}>{item.title}</Text>
            <Pressable onPress={() => remove(index)} accessibilityRole="button" accessibilityLabel={`Tirar ${item.title}`} hitSlop={8}><MaterialCommunityIcons name="close" size={18} color={C.muted} /></Pressable>
          </View>
          {item.kind !== "anotacao" && (item.date || item.time) ? <Text style={meta}>{[item.date ? displayDate(item.date) : "", item.kind === "compromisso" ? item.time : ""].filter(Boolean).join(" às ")}</Text> : null}
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
            {KINDS.map((k) => { const on = item.kind === k.value; return <Pressable key={k.value} onPress={() => setKind(index, k.value)} accessibilityRole="radio" accessibilityState={{ checked: on }} style={[chip, on ? chipOn : null]}>
              <MaterialCommunityIcons name={k.icon} size={15} color={on ? "#FFFFFF" : C.muted} /><Text style={[chipText, on ? { color: "#FFFFFF" } : null]}>{k.label}</Text>
            </Pressable>; })}
          </View>
        </Card>)}
      </View> : <>
        <Field label="O que está na sua cabeça?" value={text} onChangeText={setText} multiline style={{ minHeight: 170 }} autoFocus
          placeholder={"pagar a luz amanhã\ndentista quinta às 15h\nideia: vender bolo de pote\ncomprar ração"} />
        <Text style={meta}>Datas e horários são entendidos do jeito que você fala: hoje, amanhã, sexta, 15/12, dia 5, às 14h. Comece com “ideia:” para guardar como anotação.</Text>
      </>}
    </AppModal>
  );
}

/** Aviso de tarefas atrasadas, com um toque para remanejar para os próximos dias. */
export function OverdueBanner() {
  const { data, updateData } = useAppData();
  const today = localDateKey();
  const moves = useMemo(() => planReschedule(data.tasks, today), [data.tasks, today]);
  if (!moves.length) return null;
  const apply = () => {
    const to = new Map(moves.map((m) => [m.id, m.to]));
    const now = new Date().toISOString();
    const updated = { ...data, tasks: data.tasks.map((t) => to.has(t.id) ? { ...t, dueDate: to.get(t.id)!, updatedAt: now } : t) };
    updateData(() => updated);
    void refreshLocalNotifications(updated);
    const days = new Set(moves.map((m) => m.to)).size;
    const where = days > 1 ? `os próximos ${days} dias` : moves[0].to === today ? "hoje" : displayDate(moves[0].to);
    toast(`${moves.length} ${moves.length === 1 ? "tarefa remanejada" : "tarefas remanejadas"} para ${where}.`);
  };
  return (
    <Card style={{ gap: 10, backgroundColor: C.amberSoft, borderColor: C.amberSoft }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
        <MaterialCommunityIcons name="calendar-refresh" size={21} color="#80611E" />
        <Text style={[itemTitle, { flex: 1 }]}>{moves.length} {moves.length === 1 ? "tarefa atrasada" : "tarefas atrasadas"}</Text>
      </View>
      <Text style={meta}>O Dá Conta redistribui a partir de hoje, até 3 por dia, começando pelas de prioridade alta.</Text>
      <PrimaryButton title="Remanejar para os próximos dias" icon="calendar-arrow-right" tone="ink" onPress={apply} />
    </Card>
  );
}

const itemTitle = { color: C.ink, fontFamily: SANS, fontSize: 15, fontWeight: "700" as const, lineHeight: 21 };
const meta = { color: C.muted, fontFamily: SANS, fontSize: 12.5, lineHeight: 18 };
const chip = { flexDirection: "row" as const, alignItems: "center" as const, gap: 5, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999, borderWidth: 1, borderColor: C.line, backgroundColor: C.surface };
const chipOn = { backgroundColor: C.green, borderColor: C.green };
const chipText = { color: C.muted, fontFamily: SANS, fontSize: 12.5, fontWeight: "700" as const };
