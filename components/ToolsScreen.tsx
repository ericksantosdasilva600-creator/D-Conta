import { useState } from "react";
import { Linking, Platform, Pressable, Text, TextInput, View } from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Card, ChoiceChips, Header, Page } from "@/components/app-ui";
import { C, PILLARS, SANS } from "@/lib/design";
import { TOOL_CATEGORIES, filterTools, toolUrl, type Tool, type ToolCategory } from "@/lib/ferramentas";
import { SITE_ORIGIN, SITE_ROOT } from "@/lib/site";

const open = (tool: Tool) => {
  const base = Platform.OS === "web" ? SITE_ROOT : SITE_ORIGIN;
  void Linking.openURL(toolUrl(tool, base)).catch(() => undefined);
};

/** Aba Ferramentas: as calculadoras e os guias grátis do site, num lugar só. */
export function ToolsScreen() {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<ToolCategory | "Todas">("Todas");
  const list = filterTools(query, category);
  const p = PILLARS.money;
  return (
    <Page>
      <Header eyebrow="Dá Conta · Ferramentas" title="Ferramentas." subtitle="As calculadoras e os guias grátis do site, num lugar só. Sem cadastro." />
      <View style={{ gap: 12 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: C.surface, borderColor: C.line, borderWidth: 1, borderRadius: 14, paddingHorizontal: 12 }}>
          <MaterialCommunityIcons name="magnify" size={20} color={C.muted} />
          <TextInput value={query} onChangeText={setQuery} placeholder="Buscar: 13º, Pomodoro, cartão…" placeholderTextColor={C.muted} accessibilityLabel="Buscar ferramenta" style={{ flex: 1, paddingVertical: 12, fontFamily: SANS, fontSize: 15, color: C.ink }} />
        </View>
        <ChoiceChips values={["Todas", ...TOOL_CATEGORIES]} selected={category} onSelect={(v) => setCategory(v as ToolCategory | "Todas")} />
      </View>
      {list.length ? (
        <View style={{ gap: 10 }}>
          {list.map((tool) => (
            <Pressable key={`${tool.kind}/${tool.slug}`} onPress={() => open(tool)} accessibilityRole="link" accessibilityLabel={`${tool.kind === "guias" ? "Guia" : "Calculadora"}: ${tool.title}. ${tool.description}`}
              style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 12, padding: 14, borderRadius: 14, borderWidth: 1, borderColor: C.line, backgroundColor: C.surface, opacity: pressed ? 0.8 : 1 })}>
              <View style={{ width: 40, height: 40, borderRadius: 12, alignItems: "center", justifyContent: "center", backgroundColor: p.soft }}>
                <MaterialCommunityIcons name={tool.kind === "guias" ? "book-open-page-variant-outline" : "calculator-variant-outline"} size={22} color={p.text} />
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={{ fontFamily: SANS, fontSize: 15, fontWeight: "800", color: C.ink }}>{tool.title}</Text>
                <Text style={{ fontFamily: SANS, fontSize: 13, color: C.muted, marginTop: 2 }}>{tool.description}</Text>
              </View>
              <MaterialCommunityIcons name="open-in-new" size={18} color={C.muted} />
            </Pressable>
          ))}
        </View>
      ) : (
        <Card><Text style={{ fontFamily: SANS, fontSize: 14, color: C.muted }}>Nada encontrado. Tente outra palavra, como salário ou cartão.</Text></Card>
      )}
      <Text style={{ fontFamily: SANS, fontSize: 12, color: C.muted }}>Cada ferramenta abre no site, em outra página. Nada do que você digita lá é enviado ou guardado.</Text>
    </Page>
  );
}
