import { ScrollView, View, useWindowDimensions } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Header } from "@/components/app-ui";
import { Spreadsheet } from "@/components/Spreadsheet";
import { C } from "@/lib/design";

/** Aba Planilha: modo manual, do jeito do Excel. Usa a largura toda (até 1240 px). */
export default function PlanilhaRoute() {
  const { width } = useWindowDimensions();
  const pad = width < 700 ? 14 : 24;
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.paper }} edges={["top", "left", "right"]}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ alignItems: "center", paddingBottom: 120 }}>
        <View style={{ width: "100%", maxWidth: 1240, paddingHorizontal: pad, paddingTop: 17, gap: 16 }}>
          <Header eyebrow="Dá Conta · Planilha" title="Planilha." subtitle="Para quem prefere fazer na mão: células, fórmulas e abas, como no Excel." />
          <Spreadsheet />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
