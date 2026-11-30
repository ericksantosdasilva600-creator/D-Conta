import React from "react";
import { Text, View } from "react-native";
import { ChoiceChips } from "@/components/app-ui";
import { useAppData } from "@/lib/app-data";
import { C, SANS } from "@/lib/design";
import { DATE_FORMAT_IDS, formatDateKey, localDateKey } from "@/lib/format";

/** Escolher como as datas aparecem. Vale para o app todo: movimentos, contas, tarefas e estudos. */
export function DateFormatPicker() {
  const { data, updateData } = useAppData();
  const sample = localDateKey();
  const labels = DATE_FORMAT_IDS.map((id) => formatDateKey(sample, id));
  const selected = formatDateKey(sample, data.dateFormat);
  return (
    <View style={{ gap: 8 }}>
      <Text accessibilityRole="header" style={{ color: C.ink, fontFamily: SANS, fontSize: 15, fontWeight: "800" }}>Formato da data</Text>
      <ChoiceChips values={labels} selected={selected} onSelect={(label) => { const id = DATE_FORMAT_IDS[labels.indexOf(label)]; if (id) updateData((c) => ({ ...c, dateFormat: id })); }} />
      <Text style={{ color: C.muted, fontFamily: SANS, fontSize: 12.5, lineHeight: 18 }}>Vale para todas as datas do app. Os exemplos mostram a data de hoje.</Text>
    </View>
  );
}
