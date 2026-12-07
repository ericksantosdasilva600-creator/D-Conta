import type { ComponentProps } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Header, Page } from "@/components/app-ui";
import { DateFormatPicker } from "@/components/DateFormatPicker";
import { useAppData, type ThemeMode } from "@/lib/app-data";
import { C, PILLARS, SANS, type Pillar } from "@/lib/design";

type Icon = ComponentProps<typeof MaterialCommunityIcons>["name"];

/** O que não cabe nos 5 itens da barra de baixo. Cada linha leva a cor do seu pilar. */
const ITEMS: { path: string; label: string; detail: string; icon: Icon; pillar: Pillar }[] = [
  { path: "/notes", label: "Anotações", detail: "Ideias rápidas, ligadas às tarefas", icon: "note-text-outline", pillar: "notes" },
  { path: "/planilha", label: "Planilha", detail: "Do jeito do Excel: células, fórmulas e abas", icon: "table-large", pillar: "money" },
  { path: "/ferramentas", label: "Ferramentas", detail: "Calculadoras e guias grátis: 13º, férias, Pomodoro…", icon: "calculator-variant-outline", pillar: "money" },
  { path: "/insights", label: "Gráficos", detail: "Dinheiro, hábitos e água em números", icon: "chart-box-outline", pillar: "money" },
  { path: "/reminders", label: "Lembretes", detail: "Água, remédio, academia, do seu jeito", icon: "bell-outline", pillar: "tasks" },
  { path: "/plans", label: "Dá Conta Pro", detail: "O que vem por aí", icon: "star-four-points-outline", pillar: "neutral" },
  { path: "/support", label: "Ajuda e feedback", detail: "Dúvidas, ideias e problemas", icon: "lifebuoy", pillar: "neutral" },
  { path: "/settings", label: "Configurações", detail: "Conta, cores, avisos e dados", icon: "cog-outline", pillar: "neutral" },
];

const MODES: { id: ThemeMode; label: string; icon: Icon }[] = [
  { id: "auto", label: "Automático", icon: "theme-light-dark" },
  { id: "light", label: "Claro", icon: "weather-sunny" },
  { id: "dark", label: "Escuro", icon: "weather-night" },
];

export default function MoreRoute() {
  const { data, updateData } = useAppData();
  return (
    <Page>
      <Header eyebrow="Dá Conta · Mais" title="Mais coisas." subtitle="Ferramentas, gráficos, lembretes e ajustes num lugar só." />
      <View style={styles.list}>
        {ITEMS.map((item) => {
          const p = PILLARS[item.pillar];
          return (
            <Pressable key={item.path} onPress={() => router.push(item.path as never)} accessibilityRole="link" accessibilityLabel={item.label}
              style={({ pressed }) => [styles.row, { opacity: pressed ? 0.78 : 1, transform: [{ scale: pressed ? 0.99 : 1 }] }]}>
              <View style={[styles.tab, { backgroundColor: p.tab }]} />
              <View style={[styles.icon, { backgroundColor: p.soft }]}><MaterialCommunityIcons name={item.icon} size={20} color={p.text} /></View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={styles.label}>{item.label}</Text>
                <Text style={styles.detail}>{item.detail}</Text>
              </View>
              <MaterialCommunityIcons name="chevron-right" size={20} color={C.muted} />
            </Pressable>
          );
        })}
      </View>

      <View style={{ gap: 10 }}>
        <Text accessibilityRole="header" style={styles.section}>Aparência</Text>
        <View style={styles.modes} accessibilityRole="radiogroup" accessibilityLabel="Modo de cor">
          {MODES.map((m) => {
            const on = data.themeMode === m.id;
            return (
              <Pressable key={m.id} onPress={() => updateData((c) => ({ ...c, themeMode: m.id, darkMode: m.id === "dark" }))} accessibilityRole="radio" accessibilityState={{ checked: on }}
                style={[styles.mode, on ? styles.modeOn : null]}>
                <MaterialCommunityIcons name={m.icon} size={18} color={on ? "#FFFFFF" : C.muted} />
                <Text style={[styles.modeText, on ? { color: "#FFFFFF" } : null]}>{m.label}</Text>
              </Pressable>
            );
          })}
        </View>
        <Text style={styles.detail}>Automático segue o modo escuro do seu celular ou computador.</Text>
      </View>
      <View style={{ gap: 10 }}>
        <DateFormatPicker />
      </View>
    </Page>
  );
}

const styles = StyleSheet.create({
  list: { gap: 10 },
  row: { flexDirection: "row", alignItems: "center", gap: 13, paddingVertical: 15, paddingRight: 15, paddingLeft: 0, minHeight: 72, backgroundColor: C.surface, borderRadius: 20, borderWidth: 1, borderColor: C.line, overflow: "hidden", shadowColor: C.shadow, shadowOpacity: 0.045, shadowRadius: 15, shadowOffset: { width: 0, height: 6 }, elevation: 1 },
  tab: { width: 6, alignSelf: "stretch", borderTopRightRadius: 6, borderBottomRightRadius: 6 },
  icon: { width: 44, height: 44, borderRadius: 15, alignItems: "center", justifyContent: "center" },
  label: { color: C.ink, fontFamily: SANS, fontSize: 16, fontWeight: "800", letterSpacing: -0.2 },
  detail: { color: C.muted, fontFamily: SANS, fontSize: 13, lineHeight: 18, marginTop: 2 },
  section: { color: C.ink, fontFamily: SANS, fontSize: 19, fontWeight: "800", letterSpacing: -0.4 },
  modes: { flexDirection: "row", gap: 8 },
  mode: { flex: 1, minHeight: 52, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 7, borderRadius: 16, borderWidth: 1, borderColor: C.line, backgroundColor: C.surface },
  modeOn: { backgroundColor: C.green, borderColor: C.green },
  modeText: { color: C.ink, fontFamily: SANS, fontSize: 13, fontWeight: "700" },
});
