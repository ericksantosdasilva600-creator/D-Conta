import { useState } from "react";
import { Text, View } from "react-native";
import { Card, Field, SectionTitle } from "@/components/app-ui";
import { useAppData } from "@/lib/app-data";
import { C, SANS } from "@/lib/design";
import { money, parseAmount } from "@/lib/format";
import { splitBill } from "@/lib/split";

const muted = { color: C.muted, fontFamily: SANS, fontSize: 13, lineHeight: 19 };

/** Dividir a conta do bar ou do restaurante entre amigos: taxa de serviço e itens à parte só para quem consumiu. */
export function SplitPanel() {
  const { data } = useAppData();
  const [totalText, setTotalText] = useState("");
  const [peopleText, setPeopleText] = useState("2");
  const [feeText, setFeeText] = useState("10");
  const [extraText, setExtraText] = useState("");
  const [whoText, setWhoText] = useState("");
  const total = parseAmount(totalText);
  const people = Math.floor(Number(peopleText) || 0);
  const extra = parseAmount(extraText);
  const fee = feeText.trim() === "" ? 0 : parseAmount(feeText.replace("%", ""));
  const feeBad = !Number.isFinite(fee) || fee < 0 || fee > 100;
  const tooMuch = extra > total && total > 0;
  const result = total > 0 && people > 0 && !tooMuch && !feeBad ? splitBill({ total, taxa: fee, pessoas: people, extra, quemExtra: Number(whoText) || people }) : null;
  const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);

  return (
    <View style={{ gap: 12 }}>
      <SectionTitle title="Dividir a conta" />
      <Card style={{ gap: 10 }}>
        <Field label="Valor da conta" value={totalText} onChangeText={setTotalText} keyboardType="decimal-pad" placeholder="0,00" />
        <Field label="Quantas pessoas" value={peopleText} onChangeText={(v) => setPeopleText(v.replace(/\D/g, "").slice(0, 3))} keyboardType="number-pad" placeholder="2" />
        <Field label="Taxa de serviço (%)" value={feeText} onChangeText={setFeeText} keyboardType="decimal-pad" placeholder="10" error={feeBad ? "Use um número entre 0 e 100." : undefined} />
        <Field label="Itens só de alguns (bebidas, por exemplo), em reais" value={extraText} onChangeText={setExtraText} keyboardType="decimal-pad" placeholder="0,00 (deixe vazio se não tiver)" />
        {extra > 0 ? <Field label="Quantas pessoas consumiram esses itens" value={whoText} onChangeText={(v) => setWhoText(v.replace(/\D/g, "").slice(0, 3))} keyboardType="number-pad" placeholder={String(people || "")} /> : null}
        {tooMuch ? <Text style={{ color: C.coralText, fontFamily: SANS, fontSize: 13 }}>Os itens à parte não podem passar do valor da conta. O valor da conta é a soma de tudo, incluindo esses itens.</Text> : null}
      </Card>
      {result ? (
        <Card style={{ gap: 8 }} >
          <Text accessibilityLiveRegion="polite" style={{ color: C.ink, fontFamily: SANS, fontSize: 15, fontWeight: "800" }}>Total a pagar: {money(result.total, data.currency)}</Text>
          <Text style={muted}>Conta {money(result.conta, data.currency)} + taxa de serviço {money(result.taxa, data.currency)}</Text>
          {result.grupos.map((g) => {
            const quem = result.quemExtra ? ` que ${g.extra ? "" : "não "}${plural(g.qtd, "consumiu", "consumiram")} os itens à parte` : "";
            return (
              <View key={`${g.extra}-${g.valor}`} style={{ flexDirection: "row", justifyContent: "space-between", gap: 10 }}>
                <Text style={{ color: C.ink, fontFamily: SANS, fontSize: 14, flex: 1 }}>{g.qtd} {plural(g.qtd, "pessoa", "pessoas")}{quem} {plural(g.qtd, "paga", "pagam")}</Text>
                <Text style={{ color: C.ink, fontFamily: SANS, fontSize: 14, fontWeight: "800" }}>{money(g.valor, data.currency)}</Text>
              </View>
            );
          })}
          <Text style={muted}>A diferença de 1 centavo entre algumas pessoas é para a soma fechar exatamente o valor da conta. Confira o total com o valor impresso na conta antes de pagar.</Text>
        </Card>
      ) : null}
    </View>
  );
}
