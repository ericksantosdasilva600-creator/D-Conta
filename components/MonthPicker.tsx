import React, { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { AppModal, IconButton, PrimaryButton } from "@/components/app-ui";
import { monthKey, monthLabel } from "@/lib/finance-extra";
import { C, SANS, SERIF } from "@/lib/design";

const SHORT = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

/** Escolher o mês: ano em cima, 12 meses embaixo. Um pontinho marca os meses que já têm movimentos. */
export function MonthPicker({ visible, value, allMonths, monthsWithData, onPick, onPickAll, onClose }: { visible: boolean; value: string; allMonths: boolean; monthsWithData: Set<string>; onPick: (month: string) => void; onPickAll: () => void; onClose: () => void }) {
  const [year, setYear] = useState(() => Number(value.slice(0, 4)) || new Date().getFullYear());
  const current = monthKey();
  return (
    <AppModal visible={visible} title="Escolher o mês" subtitle="Veja e planeje qualquer mês, do passado ou do futuro." onClose={onClose}
      footer={<View style={{ gap: 9 }}>
        <PrimaryButton title="Ir para este mês" tone="light" icon="calendar-today" onPress={() => onPick(current)} />
      </View>}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <IconButton name="chevron-left" label="Ano anterior" tone="soft" onPress={() => setYear((y) => Math.max(2000, y - 1))} />
        <Text accessibilityRole="header" style={{ color: C.ink, fontFamily: SERIF, fontSize: 24, fontWeight: "700" }}>{year}</Text>
        <IconButton name="chevron-right" label="Próximo ano" tone="soft" onPress={() => setYear((y) => Math.min(2100, y + 1))} />
      </View>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
        {SHORT.map((name, i) => {
          const key = `${year}-${String(i + 1).padStart(2, "0")}`;
          const selected = !allMonths && key === value;
          const isCurrent = key === current;
          return (
            <Pressable key={key} onPress={() => onPick(key)} accessibilityRole="button" accessibilityState={{ selected }} accessibilityLabel={`${monthLabel(key)}${monthsWithData.has(key) ? ", tem movimentos" : ""}${isCurrent ? ", mês atual" : ""}`}
              style={({ pressed }) => [cell, selected ? cellOn : isCurrent ? cellNow : null, { opacity: pressed ? 0.8 : 1 }]}>
              <Text style={[cellText, selected ? { color: "#FFFFFF" } : null]}>{name}</Text>
              <View style={[dot, { backgroundColor: monthsWithData.has(key) ? (selected ? "#FFFFFF" : C.blue) : "transparent" }]} />
            </Pressable>
          );
        })}
      </View>
      <Pressable onPress={onPickAll} accessibilityRole="button" accessibilityState={{ selected: allMonths }} style={[allBtn, allMonths ? { backgroundColor: C.green, borderColor: C.green } : null]}>
        <Text style={[cellText, { textTransform: "none" }, allMonths ? { color: "#FFFFFF" } : null]}>Todos os meses juntos</Text>
      </Pressable>
      <Text style={{ color: C.muted, fontFamily: SANS, fontSize: 12, lineHeight: 17 }}>O pontinho azul marca os meses que já têm movimentos.</Text>
    </AppModal>
  );
}

const cell = { width: "22.5%" as const, minWidth: 64, flexGrow: 1, height: 58, borderRadius: 14, borderWidth: 1, borderColor: C.line, backgroundColor: C.surface, alignItems: "center" as const, justifyContent: "center" as const, gap: 4 };
const cellOn = { backgroundColor: C.green, borderColor: C.green };
const cellNow = { borderColor: C.green, borderWidth: 2 };
const cellText = { color: C.ink, fontFamily: SANS, fontSize: 15, fontWeight: "700" as const, textTransform: "capitalize" as const };
const dot = { width: 6, height: 6, borderRadius: 3 };
const allBtn = { minHeight: 50, borderRadius: 14, borderWidth: 1, borderColor: C.line, backgroundColor: C.surface, alignItems: "center" as const, justifyContent: "center" as const };
