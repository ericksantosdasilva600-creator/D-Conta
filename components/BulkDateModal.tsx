import React, { useMemo, useState } from "react";
import { Text, View } from "react-native";
import { AppModal, ChoiceChips, Field, IconButton, PrimaryButton } from "@/components/app-ui";
import { DatePickerField } from "@/components/DatePickerField";
import type { Transaction } from "@/lib/app-data";
import { C, SANS } from "@/lib/design";
import { addMonths, changeTransactionDate, monthLabel, type DateChange } from "@/lib/finance-extra";
import { displayDate, isValidDateKey, localDateKey } from "@/lib/format";

type Mode = "month" | "date" | "days";
const MODES: { id: Mode; label: string; help: string }[] = [
  { id: "month", label: "Outro mês", help: "Cada movimento vai para o mês escolhido e mantém o mesmo dia. O vencimento anda junto." },
  { id: "date", label: "Data exata", help: "Todos ficam nesta data. O vencimento anda o mesmo número de dias." },
  { id: "days", label: "Somar dias", help: "Soma (ou tira) dias de cada movimento. O vencimento anda junto." },
];

/**
 * Mudar a data de vários movimentos de uma vez ("move"), ou copiá-los para outro mês ("copy").
 * Mostra um exemplo antes de aplicar, para a pessoa ver o que vai acontecer.
 */
export function BulkDateModal({ purpose, items, defaultMonth, onApply, onClose }: { purpose: "move" | "copy"; items: Transaction[]; defaultMonth: string; onApply: (change: DateChange) => void; onClose: () => void }) {
  const [mode, setMode] = useState<Mode>("month");
  const [month, setMonth] = useState(defaultMonth);
  const [date, setDate] = useState(localDateKey());
  const [daysText, setDaysText] = useState("7");
  const [backwards, setBackwards] = useState(false);
  const copy = purpose === "copy";
  const effectiveMode: Mode = copy ? "month" : mode;

  const change: DateChange | null = useMemo(() => {
    if (effectiveMode === "month") return { kind: "month", month };
    if (effectiveMode === "date") return isValidDateKey(date) ? { kind: "date", date } : null;
    const n = Math.round(Number(daysText.replace(",", ".")));
    return Number.isFinite(n) && n > 0 && n <= 3650 ? { kind: "days", days: backwards ? -n : n } : null;
  }, [effectiveMode, month, date, daysText, backwards]);

  const first = items[0];
  const preview = first && change ? `${first.merchant || first.category}: ${displayDate(first.date)} → ${displayDate(changeTransactionDate(first, change).date)}${items.length > 1 ? ` (e mais ${items.length - 1})` : ""}` : "";
  const count = items.length;
  const noun = count === 1 ? "movimento" : "movimentos";

  return (
    <AppModal visible title={copy ? "Duplicar para outro mês" : "Mudar a data"} subtitle={`${count} ${noun} ${count === 1 ? "escolhido" : "escolhidos"}`} onClose={onClose}
      footer={<PrimaryButton title={copy ? `Duplicar ${count} ${noun}` : `Mudar a data de ${count} ${noun}`} icon={copy ? "content-copy" : "calendar-edit"} disabled={!change || count === 0} onPress={() => { if (change) onApply(change); }} />}>
      {copy ? null : <View style={{ gap: 8 }}>
        <Text style={label}>Como mudar</Text>
        <ChoiceChips values={MODES.map((m) => m.label)} selected={MODES.find((m) => m.id === mode)?.label ?? ""} onSelect={(value) => setMode(MODES.find((m) => m.label === value)?.id ?? "month")} />
      </View>}
      <Text style={help}>{copy ? "Cada movimento é copiado para o mês escolhido, no mesmo dia. Recibo e parcelas não vão na cópia." : MODES.find((m) => m.id === mode)?.help}</Text>

      {effectiveMode === "month" ? <View style={{ gap: 8 }}>
        <Text style={label}>Para qual mês?</Text>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
          <IconButton name="chevron-left" label="Mês anterior" tone="soft" onPress={() => setMonth((m) => addMonths(m, -1))} />
          <Text accessibilityLiveRegion="polite" style={{ color: C.ink, fontFamily: SANS, fontSize: 18, fontWeight: "800" }}>{monthLabel(month)}</Text>
          <IconButton name="chevron-right" label="Próximo mês" tone="soft" onPress={() => setMonth((m) => addMonths(m, 1))} />
        </View>
      </View> : null}

      {effectiveMode === "date" ? <DatePickerField label="Nova data" value={date} onChange={setDate} placeholder="Toque para escolher uma data" /> : null}

      {effectiveMode === "days" ? <View style={{ gap: 10 }}>
        <ChoiceChips values={["Para frente", "Para trás"]} selected={backwards ? "Para trás" : "Para frente"} onSelect={(value) => setBackwards(value === "Para trás")} />
        <Field label="Quantos dias" value={daysText} onChangeText={(v) => setDaysText(v.replace(/\D/g, "").slice(0, 4))} keyboardType="number-pad" placeholder="7" error={change ? undefined : "Escreva um número de dias maior que zero."} />
        <ChoiceChips values={["1 dia", "7 dias", "15 dias", "30 dias"]} selected={`${daysText} ${daysText === "1" ? "dia" : "dias"}`} onSelect={(value) => setDaysText(value.split(" ")[0])} />
      </View> : null}

      {preview ? <View style={previewBox} accessibilityLiveRegion="polite"><Text style={previewLabel}>Exemplo</Text><Text style={previewText}>{preview}</Text></View> : null}
    </AppModal>
  );
}

const label = { color: C.ink, fontFamily: SANS, fontSize: 13, fontWeight: "700" as const };
const help = { color: C.muted, fontFamily: SANS, fontSize: 13, lineHeight: 19 };
const previewBox = { backgroundColor: C.blueSoft, borderRadius: 14, padding: 13, gap: 4 };
const previewLabel = { color: C.blueText, fontFamily: SANS, fontSize: 11, fontWeight: "800" as const, letterSpacing: 1 };
const previewText = { color: C.ink, fontFamily: SANS, fontSize: 14, fontWeight: "600" as const, lineHeight: 20 };
