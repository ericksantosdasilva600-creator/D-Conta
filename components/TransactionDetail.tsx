import React, { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { AppModal, IconButton, PriorityTag, PrimaryButton, Tag } from "@/components/app-ui";
import { ReceiptPreviewImage } from "@/components/ReceiptPreviewImage";
import { accountLabel, type Transaction } from "@/lib/app-data";
import { C, SANS, SERIF } from "@/lib/design";
import { daysUntil, money } from "@/lib/format";

type Icon = React.ComponentProps<typeof MaterialCommunityIcons>["name"];

const longDate = (value: string) => {
  const date = new Date(`${value.slice(0, 10)}T12:00:00`);
  if (Number.isNaN(date.getTime())) return value || "Sem data";
  const text = new Intl.DateTimeFormat("pt-BR", { weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(date);
  return text.charAt(0).toUpperCase() + text.slice(1);
};
const createdLabel = (value?: string) => {
  if (!value) return "";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short" }).format(date).replace(",", " às");
};

/** Detalhes de um movimento: abre ao tocar na linha. Editar, duplicar e apagar ficam nos 3 pontinhos. */
export function TransactionDetail({ transaction: t, currency, onClose, onEdit, onDuplicate, onDelete, onTogglePaid }: { transaction: Transaction; currency: string; onClose: () => void; onEdit: () => void; onDuplicate: () => void; onDelete: () => void; onTogglePaid: () => void }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const expense = t.kind === "expense";
  const countdown = expense && !t.paid ? daysUntil(t.dueDate) : null;
  const dueNote = countdown === null ? "" : countdown < 0 ? `atrasada há ${Math.abs(countdown)} ${Math.abs(countdown) === 1 ? "dia" : "dias"}` : countdown === 0 ? "vence hoje" : countdown === 1 ? "vence amanhã" : `vence em ${countdown} dias`;
  const created = createdLabel(t.createdAt);

  const rows: { label: string; value: React.ReactNode }[] = [
    { label: "Status", value: <View style={{ flexDirection: "row", alignItems: "center", gap: 6, flexWrap: "wrap", justifyContent: "flex-end" }}><Tag label={expense ? (t.paid ? "Pago" : "Pendente") : "Recebido"} tone={expense && !t.paid ? "amber" : expense ? "muted" : "green"} />{dueNote ? <Tag label={dueNote} tone={countdown !== null && countdown <= 2 ? "coral" : "amber"} icon="calendar-clock" /> : null}</View> },
    { label: "Prioridade", value: <View style={{ flexDirection: "row", justifyContent: "flex-end" }}><PriorityTag priority={t.priority} /></View> },
    { label: "Categoria", value: <Text style={valueText}>{t.category}</Text> },
    { label: expense ? "Estabelecimento" : "Empresa ou pessoa", value: <Text style={t.place ? valueText : [valueText, { color: C.muted }]}>{t.place || "Não informado"}</Text> },
    { label: "Data do movimento", value: <Text style={valueText}>{longDate(t.date)}</Text> },
    ...(expense && t.dueDate ? [{ label: "Vencimento", value: <Text style={valueText}>{longDate(t.dueDate)}</Text> }] : []),
    { label: expense ? "Paga com" : "Entrou em", value: <Text style={valueText}>{accountLabel(t.account)}</Text> },
    ...(t.installment ? [{ label: "Parcela", value: <Text style={valueText}>{t.installment}</Text> }] : []),
    { label: "Registrado em", value: <Text style={[valueText, created ? null : { color: C.muted }]}>{created || "Sem data de registro (movimento antigo)"}</Text> },
  ];

  const menu: { label: string; icon: Icon; onPress: () => void; danger?: boolean }[] = [
    { label: "Editar", icon: "pencil-outline", onPress: onEdit },
    { label: "Duplicar para outro mês", icon: "content-copy", onPress: onDuplicate },
    { label: "Apagar", icon: "delete-outline", onPress: onDelete, danger: true },
  ];

  return (
    <AppModal visible title={t.merchant || t.category} subtitle={expense ? "Despesa" : "Receita"} onClose={onClose}
      headerRight={<IconButton name="dots-vertical" label="Mais opções: editar, duplicar ou apagar" tone={menuOpen ? "soft" : "default"} onPress={() => setMenuOpen((v) => !v)} />}
      footer={<View style={{ gap: 9 }}>
        {expense ? <PrimaryButton title={t.paid ? "Marcar como pendente" : "Marcar como paga"} tone="light" icon={t.paid ? "circle-outline" : "check-circle-outline"} onPress={onTogglePaid} /> : null}
        <PrimaryButton title="Editar" icon="pencil-outline" onPress={onEdit} />
      </View>}>
      {menuOpen ? <View style={menuBox} accessibilityRole="menu">
        {menu.map((item, i) => <Pressable key={item.label} accessibilityRole="menuitem" accessibilityLabel={item.label} onPress={() => { setMenuOpen(false); item.onPress(); }} style={({ pressed }) => [menuRow, i > 0 ? { borderTopWidth: 1, borderTopColor: C.line } : null, { opacity: pressed ? 0.7 : 1 }]}>
          <MaterialCommunityIcons name={item.icon} size={20} color={item.danger ? C.coralText : C.ink} />
          <Text style={[menuText, item.danger ? { color: C.coralText } : null]}>{item.label}</Text>
        </Pressable>)}
      </View> : null}
      <View style={{ gap: 4 }}>
        <Text accessibilityLabel={`${expense ? "Despesa" : "Receita"} de ${money(t.amount, currency)}`} style={[amountText, { color: expense ? C.blueText : C.greenDark }]}>{expense ? "−" : "+"}{money(t.amount, currency)}</Text>
      </View>
      <View style={listBox}>
        {rows.map((row, i) => <View key={row.label} style={[listRow, i > 0 ? { borderTopWidth: 1, borderTopColor: C.line } : null]}>
          <Text style={labelText}>{row.label}</Text>
          <View style={{ flex: 1, alignItems: "flex-end" }}>{row.value}</View>
        </View>)}
      </View>
      {t.notes ? <View style={{ gap: 6 }}><Text style={labelText}>Notas</Text><Text style={[valueText, { textAlign: "left", lineHeight: 21 }]}>{t.notes}</Text></View> : null}
      {(t.receiptUri || t.receiptId) ? <View style={{ gap: 8 }}><Text style={labelText}>Recibo</Text><ReceiptPreviewImage receiptId={t.receiptId} receiptUri={t.receiptUri} mimeType={t.receiptMimeType} style={{ width: "100%", height: 220, borderRadius: 14, backgroundColor: C.line }} /></View> : null}
    </AppModal>
  );
}

const amountText = { fontFamily: SERIF, fontSize: 36, fontWeight: "700" as const, letterSpacing: -0.6 };
const labelText = { color: C.muted, fontFamily: SANS, fontSize: 12.5, fontWeight: "600" as const };
const valueText = { color: C.ink, fontFamily: SANS, fontSize: 14, fontWeight: "600" as const, textAlign: "right" as const };
const listBox = { backgroundColor: C.surface, borderRadius: 16, borderWidth: 1, borderColor: C.line, paddingHorizontal: 14 };
const listRow = { flexDirection: "row" as const, alignItems: "center" as const, justifyContent: "space-between" as const, gap: 14, minHeight: 50, paddingVertical: 9 };
const menuBox = { backgroundColor: C.surface, borderRadius: 14, borderWidth: 1, borderColor: C.line, overflow: "hidden" as const };
const menuRow = { flexDirection: "row" as const, alignItems: "center" as const, gap: 12, minHeight: 50, paddingHorizontal: 14 };
const menuText = { color: C.ink, fontFamily: SANS, fontSize: 15, fontWeight: "700" as const };
