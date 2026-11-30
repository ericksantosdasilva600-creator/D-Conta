import { IconPicker } from "@/components/ThemePickers";
import React, { useMemo, useState } from "react";
import { Linking, Platform, Pressable, Text, View } from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import * as FileSystem from "expo-file-system/legacy";
import * as ImageManipulator from "expo-image-manipulator";
import { AppModal, ChoiceChips, Field, PrimaryButton, PriorityPicker, Tag } from "@/components/app-ui";
import { ReceiptPreviewImage } from "@/components/ReceiptPreviewImage";
import { DatePickerField } from "@/components/DatePickerField";
import { ACCOUNTS, accountLabel, useAppData, EXPENSE_CATEGORIES, INCOME_CATEGORIES, type AccountId, type FinanceScope, type Priority, type Transaction, type TransactionKind } from "@/lib/app-data";
import { C, SANS } from "@/lib/design";
import { createId, isValidDateKey, localDateKey, parseAmount } from "@/lib/format";
import { LOCAL_ONLY } from "@/lib/local-mode";

async function keepReceipt(uri: string, base64?: string | null) {
  if (Platform.OS === "web") return base64 ? `data:image/jpeg;base64,${base64}` : uri;
  const root = FileSystem.documentDirectory;
  if (!root) return uri;
  const destination = `${root}receipt-${createId()}.jpg`;
  await FileSystem.copyAsync({ from: uri, to: destination });
  return destination;
}

export function TransactionForm({ visible, initial, duplicateOf, defaultScope = "personal", onClose, onSave }: { visible: boolean; initial?: Transaction | null; duplicateOf?: Transaction | null; defaultScope?: FinanceScope; onClose: () => void; onSave: (transaction: Transaction, categoryToAdd?: { kind: TransactionKind; name: string }, installments?: number) => void }) {
  const { data } = useAppData();
  // Ao editar, parte do movimento; ao duplicar, parte da cópia (que entra como um movimento novo).
  const seed = initial ?? duplicateOf ?? null;
  const [kind, setKind] = useState<TransactionKind>(seed?.kind ?? "expense");
  const [scope] = useState<FinanceScope>(seed?.scope ?? defaultScope);
  const [account, setAccount] = useState<AccountId>(seed?.account ?? "main");
  const [installments, setInstallments] = useState("1");
  const [amount, setAmount] = useState(seed ? String(seed.amount).replace(".", ",") : "");
  const [merchant, setMerchant] = useState(seed?.merchant ?? "");
  const [place, setPlace] = useState(seed?.place ?? "");
  const [icon, setIcon] = useState(seed?.icon ?? "");
  const [category, setCategory] = useState(seed?.category ?? EXPENSE_CATEGORIES[0]);
  const [date, setDate] = useState(seed?.date ?? localDateKey());
  const [dueDate, setDueDate] = useState(seed?.dueDate ?? "");
  const [paid, setPaid] = useState(seed?.paid ?? true);
  const [priority, setPriority] = useState<Priority>(seed?.priority ?? "medium");
  const [notes, setNotes] = useState(seed?.notes ?? "");
  const [receiptUri, setReceiptUri] = useState(seed?.receiptUri ?? "");
  const [receiptId, setReceiptId] = useState(seed?.receiptId);
  const [receiptPendingBase64, setReceiptPendingBase64] = useState(seed?.receiptPendingBase64);
  const [receiptMimeType, setReceiptMimeType] = useState(seed?.receiptMimeType ?? (seed?.receiptId ? "image/jpeg" : undefined));
  const [cameraMessage, setCameraMessage] = useState("");
  const [error, setError] = useState("");
  const [newCategory, setNewCategory] = useState("");
  const [addingCategory, setAddingCategory] = useState(false);
  const clearReceipt = () => { setReceiptUri(""); setReceiptId(undefined); setReceiptPendingBase64(undefined); setReceiptMimeType(undefined); };


  const categories = useMemo(() => {
    const choices = kind === "expense"
      ? [...EXPENSE_CATEGORIES, ...data.customExpenseCategories]
      : [...INCOME_CATEGORIES, ...data.customIncomeCategories];
    return seed?.kind === kind && seed.category && !choices.includes(seed.category) ? [...choices, seed.category] : choices;
  }, [kind, data.customExpenseCategories, data.customIncomeCategories, seed]);

  // Lugares que você já usou, do mais frequente para o menos: um toque preenche o estabelecimento.
  const recentPlaces = useMemo(() => {
    const count = new Map<string, number>();
    data.transactions.forEach((t) => { const p = t.place?.trim(); if (p) count.set(p, (count.get(p) ?? 0) + 1); });
    const typed = place.trim().toLocaleLowerCase("pt-BR");
    return [...count.entries()].sort((a, b) => b[1] - a[1]).map(([p]) => p).filter((p) => !typed || (p.toLocaleLowerCase("pt-BR").includes(typed) && p.toLocaleLowerCase("pt-BR") !== typed)).slice(0, 6);
  }, [data.transactions, place]);

  const quickOptions = useMemo(() => {
    const options = kind === "income"
      ? ["Salário", "Pix recebido", "Freela", "13º salário"]
      : ["Mercado", "iFood", "Posto de gasolina", "Uber", "Farmácia", "Padaria", "Aluguel", "Conta de luz"];
    const typed = merchant.trim().toLocaleLowerCase("pt-BR");
    return options.filter((option) => !typed || option.toLocaleLowerCase("pt-BR").includes(typed));
  }, [kind, merchant]);

  const chooseQuickOption = (value: string) => {
    setMerchant(value);
    const inferredCategory = kind === "income" ? value : ({
      Mercado: "Mercado",
      iFood: "Delivery",
      "Posto de gasolina": "Combustível",
      Uber: "Transporte",
      Farmácia: "Saúde",
      Padaria: "Alimentação",
      Aluguel: "Moradia",
      "Conta de luz": "Contas da casa",
    }[value] ?? "");
    const matchingCategory = categories.find((item) => item.toLocaleLowerCase("pt-BR") === inferredCategory.toLocaleLowerCase("pt-BR"));
    if (matchingCategory) setCategory(matchingCategory);
  };

  const changeKind = (next: TransactionKind) => {
    setKind(next);
    const nextCategories = next === "expense" ? [...EXPENSE_CATEGORIES, ...data.customExpenseCategories] : [...INCOME_CATEGORIES, ...data.customIncomeCategories];
    setCategory(nextCategories[0]);
    if (next === "income") { setPaid(true); setDueDate(""); }
  };

  const choosePhoto = async (source: "camera" | "library") => {
    setCameraMessage("");
    try {
      if (source === "camera" && Platform.OS !== "web") {
        const permission = await ImagePicker.requestCameraPermissionsAsync();
        if (!permission.granted) {
          setCameraMessage("A câmera está sem autorização. Você pode continuar sem recibo, escolher uma imagem ou permitir o acesso nas configurações do aparelho.");
          return;
        }
      }
      if (source === "library" && Platform.OS !== "web") {
        const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!permission.granted && permission.accessPrivileges !== "limited") {
          setCameraMessage("O acesso às fotos foi recusado. Você pode continuar sem recibo ou alterar a permissão nas configurações do aparelho.");
          return;
        }
      }
      const result = source === "camera"
        ? await ImagePicker.launchCameraAsync({ mediaTypes: ["images"], quality: 0.9 })
        : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], quality: 0.9 });
      if (!result.canceled && result.assets[0]) {
        const asset = result.assets[0];
        // No site (modo local) o recibo fica dentro do localStorage, que tem uns 5 MB no total: imagem bem menor.
        const smallWeb = Platform.OS === "web" && LOCAL_ONLY;
        const targetWidth = Math.min(asset.width || 1600, smallWeb ? 900 : 1600);
        let processed = await ImageManipulator.manipulateAsync(asset.uri, [{ resize: { width: targetWidth } }], { compress: smallWeb ? 0.55 : 0.68, format: ImageManipulator.SaveFormat.JPEG, base64: true });
        const byteLength = (value: string) => Math.floor(value.length * 3 / 4) - (value.endsWith("==") ? 2 : value.endsWith("=") ? 1 : 0);
        const softLimit = smallWeb ? 250 * 1024 : 1.5 * 1024 * 1024;
        if (!processed.base64 || byteLength(processed.base64) > softLimit) {
          processed = await ImageManipulator.manipulateAsync(asset.uri, [{ resize: { width: Math.min(targetWidth, smallWeb ? 700 : 1200) } }], { compress: smallWeb ? 0.4 : 0.45, format: ImageManipulator.SaveFormat.JPEG, base64: true });
        }
        if (!processed.base64 || byteLength(processed.base64) > 1.5 * 1024 * 1024) throw new Error("A imagem excede o limite de 1,5 MB após compressão.");
        setReceiptUri(await keepReceipt(processed.uri, processed.base64));
        setReceiptId(undefined);
        setReceiptPendingBase64(LOCAL_ONLY ? undefined : processed.base64);
        setReceiptMimeType("image/jpeg");
      }
    } catch {
      setCameraMessage("Não foi possível preparar o recibo. Tente outra imagem; o limite é 1,5 MB após compressão.");
    }
  };

  const submit = () => {
    const numericAmount = parseAmount(amount);
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) { setError("Informe um valor superior a zero."); return; }
    if (!merchant.trim()) { setError(kind === "expense" ? "Escreva o que foi (ex.: Mercado, Corte de cabelo)." : "Escreva o que entrou (ex.: Salário, Freela)."); return; }
    if (!isValidDateKey(date)) { setError("Escolha uma data para o movimento."); return; }
    if (kind === "expense" && dueDate && !isValidDateKey(dueDate)) { setError("Escolha uma data de vencimento válida."); return; }
    const normalizedName = newCategory.trim();
    const categoryToAdd = addingCategory && normalizedName ? { kind, name: normalizedName } : undefined;
    const transaction: Transaction = {
      id: initial?.id ?? createId(), kind, amount: numericAmount, merchant: merchant.trim(),
      category: categoryToAdd?.name ?? category, date, dueDate: kind === "expense" ? dueDate : "",
      paid: kind === "expense" ? paid : true, priority, notes: notes.trim(), receiptUri, scope, account,
      ...(initial?.installment ? { installment: initial.installment, installmentGroup: initial.installmentGroup } : {}),
      ...(initial?.recurringBillId ? { recurringBillId: initial.recurringBillId } : {}),
      ...(icon ? { icon } : {}),
      ...(place.trim() ? { place: place.trim().slice(0, 80) } : {}),
      // Registro novo ou cópia ganha a data de criação; ao editar, mantém a que já existia (movimentos antigos não têm).
      ...(initial ? (initial.createdAt ? { createdAt: initial.createdAt } : {}) : { createdAt: new Date().toISOString() }),
      ...(receiptId ? { receiptId } : {}),
      ...(receiptPendingBase64 ? { receiptPendingBase64 } : {}),
      ...(receiptMimeType ? { receiptMimeType } : {}),
    };
    const count = Math.max(1, Math.min(48, Number(installments) || 1));
    onSave(transaction, categoryToAdd, !initial && kind === "expense" && account === "card" ? count : 1);
    onClose();
  };

  const title = initial ? "Editar movimento" : duplicateOf ? "Duplicar movimento" : "Novo movimento";
  const subtitle = duplicateOf && !initial ? "Copiamos tudo para a nova data. Ajuste o que mudar e salve." : "Registre agora. Você pode revisar os detalhes depois.";
  const merchantError = error && !error.includes("valor") && !merchant.trim() ? error : undefined;
  return (
    <AppModal visible={visible} title={title} subtitle={subtitle} onClose={onClose} footer={<PrimaryButton title={initial ? "Salvar alterações" : duplicateOf ? "Salvar cópia" : "Salvar movimento"} icon="check" onPress={submit} />}>
      <View style={{ gap: 8 }}>
        <Text style={labelStyle}>Tipo de movimento</Text>
        <ChoiceChips values={["Despesa", "Receita"]} selected={kind === "expense" ? "Despesa" : "Receita"} onSelect={(value) => changeKind(value === "Despesa" ? "expense" : "income")} />
      </View>
      <Field label="Valor" value={amount} onChangeText={setAmount} keyboardType="decimal-pad" placeholder="0,00" error={error && (!Number.isFinite(parseAmount(amount)) || parseAmount(amount) <= 0) ? error : undefined} />
      {/* "O que foi" vem primeiro: é o nome que aparece em destaque na lista. */}
      <Field label={kind === "expense" ? "O que foi" : "O que entrou"} value={merchant} onChangeText={(v) => { setMerchant(v); if (error && !error.includes("valor")) setError(""); }} placeholder={kind === "expense" ? "Ex.: Arroz e feijão, Corte de cabelo" : "Ex.: Salário de novembro"} error={merchantError} />
      <IconPicker text={`${merchant} ${category}`} value={icon} onChange={setIcon} />
      {quickOptions.length ? <View style={{ gap: 7 }}><Text style={helperStyle}>Sugestões rápidas · toque para preencher</Text><ChoiceChips values={quickOptions} selected={merchant} onSelect={chooseQuickOption} horizontal={false} /></View> : null}
      <View style={{ gap: 9 }}>
        <Text style={labelStyle}>{kind === "expense" ? "Escolha o tipo de despesa" : "Escolha o tipo de receita"}</Text>
        <ChoiceChips values={categories} selected={category} onSelect={(value) => { setCategory(value); setAddingCategory(false); }} horizontal={false} />
        {addingCategory ? <View style={{ gap: 9 }}><Field label="Nome da nova categoria" value={newCategory} onChangeText={setNewCategory} placeholder="Ex.: Seguro de viagem" /><Pressable accessibilityRole="button" onPress={() => { if (newCategory.trim()) setCategory(newCategory.trim()); }}><Text style={linkStyle}>Usar esta categoria neste movimento</Text></Pressable></View> : <Pressable accessibilityRole="button" onPress={() => { setAddingCategory(true); setNewCategory(""); }} style={inlineAction}><MaterialCommunityIcons name="plus-circle-outline" size={19} color={C.green} /><Text style={linkStyle}>Criar uma categoria</Text></Pressable>}
      </View>
      <View style={{ gap: 7 }}>
        <Text style={labelStyle}>{kind === "expense" ? "Paga com" : "Entrou em"}</Text>
        <ChoiceChips values={ACCOUNTS.map((a) => a.label)} selected={accountLabel(account)} onSelect={(value) => setAccount(ACCOUNTS.find((a) => a.label === value)?.id ?? "main")} horizontal={false} />
        {kind === "expense" && account === "card" && !initial ? <Field label="Parcelas" value={installments} onChangeText={(v) => setInstallments(v.replace(/\D/g, "").slice(0, 2))} keyboardType="number-pad" placeholder="1" /> : null}
        {kind === "expense" && account === "card" && !initial && Number(installments) > 1 ? <Text style={helperStyle}>O valor total será dividido em {installments} parcelas mensais na fatura do cartão.</Text> : null}
        {scope === "trip" ? <Text style={helperStyle}>Este movimento é de “{data.tripName}”, separado das suas finanças pessoais.</Text> : null}
      </View>
      <DatePickerField label="Data do movimento" value={date} onChange={setDate} placeholder="Toque para escolher uma data" />
      {kind === "expense" ? <>
        <DatePickerField label="Vencimento (opcional)" value={dueDate} onChange={setDueDate} placeholder="Sem vencimento — toque para adicionar" clearable />
        <View style={{ gap: 8 }}><Text style={labelStyle}>Estado do pagamento</Text><ChoiceChips values={["Pago", "Pendente"]} selected={paid ? "Pago" : "Pendente"} onSelect={(value) => setPaid(value === "Pago")} /></View>
      </> : null}
      <View style={{ gap: 8 }}><Text style={labelStyle}>Prioridade</Text><PriorityPicker value={priority} onChange={setPriority} /></View>
      {/* Segundo plano: o estabelecimento é opcional e fica junto dos outros detalhes. */}
      <View style={{ gap: 7 }}>
        <Field label={kind === "expense" ? "Estabelecimento (opcional)" : "Empresa ou pessoa (opcional)"} value={place} onChangeText={setPlace} placeholder={kind === "expense" ? "Ex.: Mercadinho São José" : "Ex.: Nome da empresa"} maxLength={80} />
        {recentPlaces.length ? <><Text style={helperStyle}>Lugares que você já usou · toque para preencher</Text><ChoiceChips values={recentPlaces} selected={place} onSelect={setPlace} horizontal={false} /></> : null}
      </View>
      <View style={{ gap: 10 }}>
        <Text style={labelStyle}>Recibo (opcional)</Text>
        {(receiptUri || receiptId) ? <View style={receiptPreview}><ReceiptPreviewImage receiptId={receiptId} receiptUri={receiptUri} mimeType={receiptMimeType} style={receiptImage} /><View style={{ flex: 1, gap: 4 }}><Tag label={receiptId ? "Recibo sincronizado" : "Recibo neste aparelho"} tone={receiptId ? "blue" : "green"} /><Pressable accessibilityRole="button" onPress={() => void choosePhoto("library")}><Text style={linkStyle}>Substituir imagem</Text></Pressable><Pressable accessibilityRole="button" onPress={clearReceipt}><Text style={linkStyle}>Remover imagem</Text></Pressable></View></View> : <View style={{ flexDirection: "row", gap: 9 }}><Pressable accessibilityRole="button" onPress={() => void choosePhoto("camera")} style={captureButton}><MaterialCommunityIcons name="camera-outline" size={18} color={C.greenDark} /><Text style={captureText}>Câmera</Text></Pressable><Pressable accessibilityRole="button" onPress={() => void choosePhoto("library")} style={captureButton}><MaterialCommunityIcons name="image-multiple-outline" size={18} color={C.greenDark} /><Text style={captureText}>Galeria</Text></Pressable></View>}
        {cameraMessage ? <View style={permissionNotice}><Text style={noticeText}>{cameraMessage}</Text>{Platform.OS !== "web" ? <Pressable accessibilityRole="button" onPress={() => void Linking.openSettings()}><Text style={linkStyle}>Abrir configurações</Text></Pressable> : null}</View> : null}
      </View>
      <Field label="Notas (opcional)" value={notes} onChangeText={setNotes} multiline placeholder="Um detalhe que você queira lembrar…" />
      {error && !error.includes("valor") && merchant.trim() ? <Text accessibilityRole="alert" style={{ color: C.danger, fontFamily: SANS, fontSize: 12 }}>{error}</Text> : null}
      <Text style={helperStyle}>Os dados são salvos neste aparelho. O lembrete de vencimento exige permissão para notificações.</Text>
    </AppModal>
  );
}

const labelStyle = { color: C.ink, fontFamily: SANS, fontSize: 13, fontWeight: "700" as const };
const linkStyle = { color: C.green, fontFamily: SANS, fontSize: 13, fontWeight: "700" as const };
const helperStyle = { color: C.muted, fontFamily: SANS, fontSize: 12, lineHeight: 17 };
const inlineAction = { minHeight: 38, flexDirection: "row" as const, alignItems: "center" as const, gap: 7 };
const captureButton = { flex: 1, minHeight: 46, flexDirection: "row" as const, alignItems: "center" as const, justifyContent: "center" as const, gap: 8, backgroundColor: C.greenSoft, borderRadius: 14 };
const captureText = { color: C.greenDark, fontFamily: SANS, fontSize: 13, fontWeight: "700" as const };
const receiptPreview = { flexDirection: "row" as const, alignItems: "center" as const, gap: 12, backgroundColor: C.surface, borderRadius: 15, padding: 10, borderColor: C.line, borderWidth: 1 };
const receiptImage = { width: 66, height: 66, borderRadius: 11, backgroundColor: C.line };
const permissionNotice = { backgroundColor: C.amberSoft, padding: 12, borderRadius: 13, gap: 8 };
const noticeText = { color: "#80611E", fontFamily: SANS, fontSize: 12, lineHeight: 17 };
