import React from "react";
import { ActivityIndicator, Image, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions, type TextInputProps } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { usePathname } from "expo-router";
import { C, PILLARS, PRIORITY_COLORS, PRIORITY_LABELS, SANS, pillarForPath } from "@/lib/design";
import type { Priority } from "@/lib/app-data";
import { useAppData } from "@/lib/app-data";
import { AmbientGlow, Rise, ScreenEnter } from "@/components/motion";

export function Page({ children, scroll = true }: { children: React.ReactNode; scroll?: boolean }) {
  const { width } = useWindowDimensions();
  const maxWidth = Platform.OS === "web" && width >= 1024 ? 1080 : 640;
  const pathname = usePathname() ?? "/";
  const inner = <ScreenEnter trigger={pathname} style={[styles.content, { maxWidth }]}>{children}</ScreenEnter>;
  return (
    <SafeAreaView style={styles.page} edges={["top", "left", "right"]}>
      <AmbientGlow />
      {scroll ? <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={[styles.scrollContent, { paddingBottom: 140 }]}>{inner}</ScrollView> : inner}
    </SafeAreaView>
  );
}

/** A lupa fica no cabeçalho de cada tela (antes era um botão flutuante que cobria o conteúdo). */
export const SearchContext = React.createContext<(() => void) | null>(null);

export function Header({ eyebrow, title, subtitle, right }: { eyebrow?: string; title: string; subtitle?: string; right?: React.ReactNode }) {
  const openSearch = React.useContext(SearchContext);
  const pillar = PILLARS[pillarForPath(usePathname() ?? "/")];
  return (
    <View style={styles.header}>
      <View style={{ flex: 1, minWidth: 0 }}>
        {!!eyebrow && <View style={[styles.eyebrowRow, { backgroundColor: pillar.soft }]}><View style={[styles.eyebrowMark, { backgroundColor: pillar.tab }]} /><Text numberOfLines={1} style={[styles.eyebrow, { color: pillar.text }]}>{eyebrow.toLocaleUpperCase("pt-BR")}</Text></View>}
        <Text accessibilityRole="header" style={styles.title}>{title}</Text>
        {!!subtitle && <Text style={styles.subtitle}>{subtitle}</Text>}
      </View>
      {openSearch ? <IconButton name="magnify" label="Buscar e perguntar ao assistente" onPress={openSearch} /> : null}
      {right}
    </View>
  );
}

export function BrandMark({ size = 38 }: { size?: number }) {
  return (
    <View accessibilityRole="image" accessibilityLabel="Símbolo Dá Conta: quatro pilares ligados" style={[styles.brandMark, { width: size, height: size, borderRadius: size * 0.34 }]}>
      <Image source={require("../assets/images/brand-mark.png")} style={{ width: size, height: size, borderRadius: size * 0.34 }} resizeMode="contain" accessible={false} />
    </View>
  );
}

export function SectionTitle({ title, action, onAction }: { title: string; action?: string; onAction?: () => void }) {
  return (
    <View style={styles.sectionTitleRow}>
      <Text accessibilityRole="header" style={styles.sectionTitle}>{title}</Text>
      {action && onAction ? <Pressable onPress={onAction} accessibilityRole="button" hitSlop={8} style={styles.smallLink}><Text style={styles.smallLinkText}>{action}</Text></Pressable> : null}
    </View>
  );
}

// No site, deixa o "afundar" do botão suave; no celular o toque já é instantâneo.
const PRESS_TRANSITION = (Platform.OS === "web" ? { transitionProperty: "transform, opacity, background-color, border-color", transitionDuration: "140ms", transitionTimingFunction: "cubic-bezier(0.22, 1, 0.36, 1)" } : {}) as object;

export function PrimaryButton({ title, onPress, icon, disabled = false, tone = "green", accessibilityLabel }: { title: string; onPress: () => void; icon?: React.ComponentProps<typeof MaterialCommunityIcons>["name"]; disabled?: boolean; tone?: "green" | "ink" | "light" | "sun"; accessibilityLabel?: string }) {
  const backgroundColor = tone === "green" ? C.green : tone === "ink" ? C.ink : tone === "sun" ? C.sun : C.surface;
  const color = tone === "light" ? C.greenDark : tone === "sun" ? C.ink : "#FFFFFF";
  return (
    <Pressable onPress={onPress} disabled={disabled} accessibilityRole="button" accessibilityState={{ disabled }} accessibilityLabel={accessibilityLabel ?? title} style={({ pressed }) => [styles.primaryButton, PRESS_TRANSITION, { backgroundColor, borderColor: tone === "light" ? C.line : backgroundColor, opacity: disabled ? 0.5 : pressed ? 0.9 : 1, transform: [{ scale: pressed && !disabled ? 0.955 : 1 }, { translateY: pressed && !disabled ? 2 : 0 }] }]}>
      {icon ? <MaterialCommunityIcons name={icon} size={19} color={color} /> : null}
      <Text style={[styles.primaryButtonText, { color }]}>{title}</Text>
    </Pressable>
  );
}

export function IconButton({ name, onPress, label, tone = "default" }: { name: React.ComponentProps<typeof MaterialCommunityIcons>["name"]; onPress: () => void; label: string; tone?: "default" | "danger" | "soft" }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} hitSlop={8} style={({ pressed }) => [styles.iconButton, tone === "danger" ? { backgroundColor: C.dangerSoft } : tone === "soft" ? { backgroundColor: C.greenSoft } : null, { opacity: pressed ? 0.7 : 1 }]}>
      <MaterialCommunityIcons name={name} size={19} color={tone === "danger" ? C.danger : C.greenDark} />
    </Pressable>
  );
}

export function Card({ children, style }: { children: React.ReactNode; style?: React.ComponentProps<typeof View>["style"] }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function Tag({ label, tone = "green", icon }: { label: string; tone?: "green" | "coral" | "amber" | "muted" | "blue"; icon?: React.ComponentProps<typeof MaterialCommunityIcons>["name"] }) {
  const palette = tone === "coral" ? [C.coralSoft, C.danger] : tone === "amber" ? [C.amberSoft, C.amberText] : tone === "blue" ? [C.blueSoft, C.blueText] : tone === "muted" ? ["#EDF0F8", C.muted] : [C.greenSoft, C.greenDark];
  return <View style={[styles.tag, { backgroundColor: palette[0] }]}>{icon ? <MaterialCommunityIcons name={icon} size={13} color={palette[1]} /> : null}<Text style={[styles.tagText, { color: palette[1] }]}>{label}</Text></View>;
}

export function PriorityTag({ priority }: { priority: Priority }) {
  const colors = PRIORITY_COLORS[priority];
  return <View style={[styles.tag, { backgroundColor: colors.bg }]}><Text style={[styles.tagText, { color: colors.text }]}>{PRIORITY_LABELS[priority]}</Text></View>;
}

export function PriorityPicker({ value, onChange }: { value: Priority; onChange: (priority: Priority) => void }) {
  const choices: Priority[] = ["low", "medium", "high"];
  return (
    <View style={styles.choiceRow}>
      {choices.map((priority) => {
        const selected = priority === value;
        const colors = PRIORITY_COLORS[priority];
        return <Pressable key={priority} onPress={() => onChange(priority)} accessibilityRole="radio" accessibilityState={{ checked: selected }} style={[styles.choiceChip, selected ? { borderColor: colors.text, backgroundColor: colors.bg } : null]}><Text style={[styles.choiceText, selected ? { color: colors.text, fontWeight: "700" } : null]}>{PRIORITY_LABELS[priority]}</Text></Pressable>;
      })}
    </View>
  );
}

export function Field({ label, error, multiline, style, ...props }: TextInputProps & { label: string; error?: string }) {
  return (
    <View style={{ gap: 7 }}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput
        {...props}
        accessibilityLabel={props.accessibilityLabel ?? label}
        placeholderTextColor={C.muted}
        multiline={multiline}
        style={[styles.input, multiline ? { minHeight: 86, textAlignVertical: "top", paddingTop: 13 } : null, error ? { borderColor: C.danger } : null, style]}
      />
      {error ? <Text style={styles.fieldError} accessibilityRole="alert">{error}</Text> : null}
    </View>
  );
}

export function ChoiceChips({ values, selected, onSelect, horizontal = true }: { values: string[]; selected: string; onSelect: (value: string) => void; horizontal?: boolean }) {
  return (
    <View style={[styles.choiceRow, !horizontal ? { flexWrap: "wrap" } : null]}>
      {values.map((value) => <Pressable key={value} onPress={() => onSelect(value)} accessibilityRole="radio" accessibilityState={{ checked: selected === value }} style={[styles.choiceChip, selected === value ? styles.choiceChipSelected : null]}><Text style={[styles.choiceText, selected === value ? styles.choiceTextSelected : null]}>{value}</Text></Pressable>)}
    </View>
  );
}

export function AppModal({ visible, title, subtitle, onClose, children, footer, maxWidth = 520, headerRight }: { visible: boolean; title: string; subtitle?: string; onClose: () => void; children: React.ReactNode; footer?: React.ReactNode; maxWidth?: number; headerRight?: React.ReactNode }) {
  const { data } = useAppData();
  return (
    <Modal visible={visible} transparent animationType={data.reduceMotion ? "none" : "slide"} onRequestClose={onClose} statusBarTranslucent>
      <View style={styles.modalBackdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Fechar janela" />
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={styles.modalKeyboard}>
          <Rise from={46} style={[styles.modalSheet, { maxWidth }]}>
            <View style={styles.modalHandle} />
            <View style={styles.modalHeader}>
              <View style={{ flex: 1 }}>
                <Text accessibilityRole="header" style={styles.modalTitle}>{title}</Text>
                {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
              </View>
              {headerRight}
              <IconButton name="close" label="Fechar" onPress={onClose} />
            </View>
            <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 18, paddingBottom: 16 }}>{children}</ScrollView>
            {footer ? <View style={styles.modalFooter}>{footer}</View> : null}
          </Rise>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}

export function OfflineBanner() {
  const { isOnline } = useAppData();
  if (isOnline !== false) return null;
  return <View accessibilityRole="alert" style={styles.offlineBanner}><MaterialCommunityIcons name="wifi-off" size={17} color="#80611E" /><Text style={styles.offlineText}>Sem internet — você continua usando o Dá Conta normalmente; tudo fica salvo neste aparelho.</Text></View>;
}

export function StorageBanner() {
  const { storageError, retryStorage } = useAppData();
  if (!storageError) return null;
  return <View accessibilityRole="alert" style={styles.storageBanner}><View style={{ flex: 1, gap: 5 }}><Text style={styles.storageTitle}>Atenção ao armazenamento</Text><Text style={styles.storageText}>{storageError}</Text></View><Pressable onPress={() => void retryStorage()} accessibilityRole="button" style={styles.retryButton}><Text style={styles.retryText}>Tentar</Text></Pressable></View>;
}

export function LoadingState({ label = "Preparando seus dados…" }: { label?: string }) {
  return <View style={styles.loading} accessibilityLiveRegion="polite"><ActivityIndicator size="small" color={C.green} /><Text style={styles.subtitle}>{label}</Text></View>;
}

export function EmptyState({ icon, title, description, action }: { icon: React.ComponentProps<typeof MaterialCommunityIcons>["name"]; title: string; description: string; action?: React.ReactNode }) {
  return <View style={styles.emptyState}><View style={styles.emptyIcon}><MaterialCommunityIcons name={icon} size={26} color={C.green} /></View><Text style={styles.emptyTitle}>{title}</Text><Text style={styles.emptyText}>{description}</Text>{action}</View>;
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: C.paper, overflow: "hidden" },
  pageGlow: { position: "absolute", width: 520, height: 520, borderRadius: 260, right: -220, top: -300, backgroundColor: "#D7E2FF", opacity: 0.95 },
  pageGlowSmall: { position: "absolute", width: 340, height: 340, borderRadius: 170, left: -190, top: 300, backgroundColor: "#E4DBFF", opacity: 0.9 },
  scrollContent: { flexGrow: 1, alignItems: "center" },
  content: { width: "100%", maxWidth: 600, paddingHorizontal: 20, paddingTop: 22, paddingBottom: 34, gap: 22 },
  header: { flexDirection: "row", alignItems: "flex-start", gap: 14, paddingTop: 2 },
  eyebrowRow: { alignSelf: "flex-start", maxWidth: "100%", flexDirection: "row", alignItems: "center", gap: 7, marginBottom: 11, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999 },
  eyebrowMark: { width: 7, height: 7, borderRadius: 4 },
  eyebrow: { flexShrink: 1, fontFamily: SANS, color: C.green, fontWeight: "800", fontSize: 10.5, letterSpacing: 1.15 },
  title: { color: C.ink, fontFamily: SANS, fontSize: 38, lineHeight: 43, fontWeight: "800", letterSpacing: -1.25 },
  subtitle: { color: C.muted, fontFamily: SANS, fontSize: 15, lineHeight: 22, marginTop: 7, maxWidth: 560 },
  brandMark: { backgroundColor: "rgba(255,255,255,0.14)", borderWidth: 1, borderColor: "rgba(255,255,255,0.22)", alignItems: "center", justifyContent: "center", shadowColor: C.shadow, shadowOpacity: 0.1, shadowRadius: 12, shadowOffset: { width: 0, height: 5 }, elevation: 3 },
  sectionTitleRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 },
  sectionTitle: { color: C.ink, fontFamily: SANS, fontWeight: "800", fontSize: 19, letterSpacing: -0.45 },
  smallLink: { minHeight: 44, justifyContent: "center", paddingVertical: 10, paddingHorizontal: 8, marginRight: -8 },
  smallLinkText: { color: C.green, fontFamily: SANS, fontWeight: "800", fontSize: 13 },
  primaryButton: { minHeight: 56, borderRadius: 18, borderWidth: 1, paddingHorizontal: 18, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 9, shadowColor: C.shadow, shadowOpacity: 0.18, shadowRadius: 16, shadowOffset: { width: 0, height: 7 }, elevation: 3 },
  primaryButtonText: { fontFamily: SANS, fontSize: 15, fontWeight: "800", letterSpacing: -0.15 },
  iconButton: { width: 45, height: 45, borderRadius: 16, backgroundColor: C.surface, borderWidth: 1, borderColor: C.line, alignItems: "center", justifyContent: "center", shadowColor: C.shadow, shadowOpacity: 0.07, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 2 },
  card: { backgroundColor: C.surface, borderRadius: 26, padding: 20, borderColor: "#E4E9F6", borderWidth: 1, gap: 13, shadowColor: C.shadow, shadowOpacity: 0.1, shadowRadius: 26, shadowOffset: { width: 0, height: 12 }, elevation: 3 },
  tag: { alignSelf: "flex-start", flexDirection: "row", alignItems: "center", gap: 5, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 6 },
  tagText: { fontFamily: SANS, fontSize: 11, fontWeight: "700" },
  choiceRow: { flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap" },
  choiceChip: { paddingHorizontal: 14, minHeight: 44, borderRadius: 999, borderWidth: 1, borderColor: C.line, alignItems: "center", justifyContent: "center", backgroundColor: C.surface },
  choiceChipSelected: { backgroundColor: C.greenSoft, borderColor: C.green, shadowColor: C.shadow, shadowOpacity: 0.12, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 2 },
  choiceText: { fontFamily: SANS, color: C.muted, fontSize: 13, fontWeight: "700" },
  choiceTextSelected: { color: C.greenDark, fontWeight: "700" },
  fieldLabel: { color: C.ink, fontFamily: SANS, fontWeight: "800", fontSize: 13 },
  input: { minHeight: 54, paddingHorizontal: 16, borderRadius: 16, borderWidth: 1, borderColor: C.line, backgroundColor: C.surface, color: C.ink, fontFamily: SANS, fontSize: 16 },
  fieldError: { color: C.danger, fontFamily: SANS, fontSize: 12, marginTop: -3 },
  modalBackdrop: { flex: 1, justifyContent: "flex-end", alignItems: "center", backgroundColor: "rgba(11,18,48,0.55)" },
  modalKeyboard: { width: "100%", alignItems: "center", justifyContent: "flex-end", flex: 1 },
  modalSheet: { width: "100%", maxHeight: "92%", borderTopLeftRadius: 30, borderTopRightRadius: 30, backgroundColor: C.paper, paddingTop: 10, paddingHorizontal: 21, paddingBottom: Platform.OS === "web" ? 24 : 30, gap: 16, shadowColor: C.shadow, shadowOpacity: 0.2, shadowRadius: 28, shadowOffset: { width: 0, height: -8 }, elevation: 10 },
  modalHandle: { width: 40, height: 4, borderRadius: 10, backgroundColor: "#C9D3EC", alignSelf: "center", marginBottom: 2 },
  modalHeader: { flexDirection: "row", alignItems: "center", gap: 12, paddingBottom: 5 },
  modalTitle: { color: C.ink, fontFamily: SANS, fontSize: 26, lineHeight: 32, fontWeight: "800", letterSpacing: -0.65 },
  modalFooter: { paddingTop: 12, borderTopWidth: 1, borderTopColor: C.line },
  offlineBanner: { flexDirection: "row", gap: 9, alignItems: "center", backgroundColor: C.amberSoft, paddingHorizontal: 13, paddingVertical: 12, borderRadius: 14 },
  offlineText: { flex: 1, fontFamily: SANS, fontSize: 12, lineHeight: 17, color: "#80611E", fontWeight: "600" },
  storageBanner: { flexDirection: "row", gap: 12, alignItems: "center", backgroundColor: C.dangerSoft, paddingHorizontal: 14, paddingVertical: 12, borderRadius: 14 },
  storageTitle: { color: C.danger, fontFamily: SANS, fontSize: 13, fontWeight: "800" },
  storageText: { color: C.ink, fontFamily: SANS, fontSize: 12, lineHeight: 17 },
  retryButton: { minHeight: 44, justifyContent: "center", paddingHorizontal: 14, paddingVertical: 10, backgroundColor: "#FFFFFF", borderRadius: 12 },
  retryText: { color: C.danger, fontFamily: SANS, fontSize: 12, fontWeight: "800" },
  loading: { minHeight: 190, alignItems: "center", justifyContent: "center", gap: 12 },
  emptyState: { alignItems: "center", justifyContent: "center", paddingHorizontal: 14, paddingVertical: 30, gap: 10 },
  emptyIcon: { width: 62, height: 62, borderRadius: 22, backgroundColor: C.greenSoft, alignItems: "center", justifyContent: "center", marginBottom: 4 },
  emptyTitle: { color: C.ink, fontFamily: SANS, fontSize: 22, fontWeight: "800", letterSpacing: -0.45, textAlign: "center" },
  emptyText: { color: C.muted, fontFamily: SANS, fontSize: 15, lineHeight: 22, textAlign: "center", maxWidth: 340 },
}) as unknown as Record<string, any>;
