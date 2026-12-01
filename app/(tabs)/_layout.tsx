import { Redirect, Tabs, router, usePathname } from "expo-router";
import { useEffect, useState } from "react";
import type { ComponentProps } from "react";
import { Platform, Pressable, Text, View, useWindowDimensions, type ColorValue } from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { HapticTab } from "@/components/haptic-tab";
import { BrandMark, Card, Header, LoadingState, Page, PrimaryButton, SearchContext } from "@/components/app-ui";
import { CloudSyncBadge } from "@/lib/cloud-sync";
import { useAppData } from "@/lib/app-data";
import { C, PILLARS, SANS, SERIF, pillarForPath, type Pillar } from "@/lib/design";
import { QuickAddModal } from "@/components/QuickAdd";
import { AppTour } from "@/components/AppTour";
import { AssistantSearch } from "@/components/AssistantSearch";
import { resolveDark, useReminderScheduler, useSystemDark, useWebDarkMode } from "@/lib/web-effects";
import { refreshLocalNotifications } from "@/lib/local-notifications";
import { ToastHost, toast } from "@/lib/toast";

type Icon = ComponentProps<typeof MaterialCommunityIcons>["name"];

/** Abas do fichário no computador: cada uma com a cor do seu pilar. */
const BINDER_TABS: { path: string; label: string; icon: Icon; pillar: Pillar }[] = [
  { path: "/", label: "Hoje", icon: "white-balance-sunny", pillar: "today" },
  { path: "/finance", label: "Finanças", icon: "wallet-outline", pillar: "money" },
  { path: "/habits", label: "Hábitos & Saúde", icon: "heart-pulse", pillar: "routine" },
  { path: "/tasks", label: "Tarefas", icon: "checkbox-marked-circle-outline", pillar: "tasks" },
  { path: "/notes", label: "Anotações", icon: "note-text-outline", pillar: "notes" },
  { path: "/planilha", label: "Planilha", icon: "table-large", pillar: "money" },
  { path: "/ferramentas", label: "Ferramentas", icon: "calculator-variant-outline", pillar: "money" },
];
/** Atalhos menores, à direita das abas. */
const UTILITY_LINKS: { path: string; label: string; icon: Icon }[] = [
  { path: "/insights", label: "Gráficos", icon: "chart-box-outline" },
  { path: "/reminders", label: "Lembretes", icon: "bell-outline" },
  { path: "/plans", label: "Dá Conta Pro", icon: "star-four-points-outline" },
  { path: "/support", label: "Ajuda e feedback", icon: "lifebuoy" },
  { path: "/settings", label: "Configurações", icon: "cog-outline" },
];
/** Rotas que ficam dentro de "Mais" no celular: a aba Mais aparece ativa nelas. */
const MORE_PATHS = ["/more", "/notes", "/planilha", "/ferramentas", "/insights", "/reminders", "/plans", "/support", "/settings"];

const isActive = (path: string, pathname: string) => path === "/" ? pathname === "/" : pathname === path || pathname.startsWith(`${path}/`);

export default function TabLayout() {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const pathname = usePathname();
  const { data, loading, storageReady, storageError, retryStorage, recoverStorage, updateData } = useAppData();
  const bottomPadding = Platform.OS === "web" ? 11 : Math.max(insets.bottom, 8);
  const desktop = Platform.OS === "web" && width >= 1024;
  const [quickOpen, setQuickOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const systemDark = useSystemDark();
  const dark = resolveDark(data.themeMode, systemDark);
  useWebDarkMode(dark);
  useReminderScheduler(data, (title, body) => toast(`${title} · ${body}`, "bell-ring-outline", 6000), !loading && storageReady);
  useEffect(() => {
    if (Platform.OS === "web" || loading) return;
    const id = setTimeout(() => { void refreshLocalNotifications(data); }, 1500);
    return () => clearTimeout(id);
  }, [data, loading]);
  if (loading) return <LoadingState />;
  if (!storageReady) return <StorageRecoveryScreen message={storageError} onRetry={retryStorage} onRecover={recoverStorage} />;
  if (!data.onboarded) return <Redirect href="/onboarding" />;

  const inMore = MORE_PATHS.some((p) => isActive(p, pathname));
  // Ícone da barra de baixo: a aba ativa ganha um traço na cor do pilar em cima do ícone (como a orelha de uma aba).
  const tabIcon = (name: Icon, pillar: Pillar, forceActive?: boolean) => function TabBarIcon({ color, focused }: { color: ColorValue; focused: boolean }) {
    return <TabIcon name={name} pillar={pillar} color={color} on={focused || !!forceActive} />;
  };
  const tabs = <Tabs screenOptions={{
    tabBarInactiveTintColor: C.muted,
    headerShown: false,
    tabBarButton: HapticTab,
    tabBarLabelStyle: { fontSize: 11, fontWeight: "700", marginTop: 2 },
    tabBarStyle: desktop ? { display: "none" } : { paddingTop: 9, paddingBottom: bottomPadding, height: 62 + bottomPadding, backgroundColor: C.paper, borderTopColor: C.line, borderTopWidth: 1 },
  }}>
    <Tabs.Screen name="index" options={{ title: "Hoje", tabBarActiveTintColor: PILLARS.today.text, tabBarIcon: tabIcon("white-balance-sunny", "today") }} />
    <Tabs.Screen name="finance" options={{ title: "Finanças", tabBarActiveTintColor: PILLARS.money.text, tabBarIcon: tabIcon("wallet-outline", "money") }} />
    <Tabs.Screen name="habits" options={{ title: "Hábitos", tabBarActiveTintColor: PILLARS.routine.text, tabBarIcon: tabIcon("heart-outline", "routine") }} />
    <Tabs.Screen name="tasks" options={{ title: "Tarefas", tabBarActiveTintColor: PILLARS.tasks.text, tabBarIcon: tabIcon("checkbox-marked-circle-outline", "tasks") }} />
    <Tabs.Screen name="more" options={{ title: "Mais", tabBarActiveTintColor: C.ink, tabBarLabelStyle: { fontSize: 11, fontWeight: "700", marginTop: 2, color: inMore ? C.ink : C.muted }, tabBarIcon: tabIcon("dots-horizontal-circle-outline", "neutral", inMore) }} />
    <Tabs.Screen name="notes" options={{ href: null }} />
    <Tabs.Screen name="planilha" options={{ href: null }} />
    <Tabs.Screen name="ferramentas" options={{ href: null }} />
    <Tabs.Screen name="settings" options={{ href: null }} />
    <Tabs.Screen name="reminders" options={{ href: null }} />
    <Tabs.Screen name="plans" options={{ href: null }} />
    <Tabs.Screen name="support" options={{ href: null }} />
    <Tabs.Screen name="insights" options={{ href: null }} />
  </Tabs>;

  // O botão de registro rápido é financeiro: só aparece onde faz sentido (Hoje e Finanças).
  // A lupa saiu daqui e foi para o cabeçalho de cada tela, para não cobrir o conteúdo.
  const showFab = pathname === "/" || pathname === "/finance";
  const overlay = <>
    {showFab ? <Pressable onPress={() => setQuickOpen(true)} accessibilityRole="button" accessibilityLabel="Registrar gasto ou receita" style={({ pressed }) => [fabStyle, { bottom: desktop ? 28 : 62 + bottomPadding + 14, opacity: pressed ? 0.85 : 1 }]}>
      <MaterialCommunityIcons name="plus" size={28} color="#FFFFFF" />
    </Pressable> : null}
    <AppTour />
    <AssistantSearch visible={searchOpen} onClose={() => setSearchOpen(false)} />
    <QuickAddModal visible={quickOpen} onClose={() => setQuickOpen(false)} onSaved={(message) => toast(message)} />
    <ToastHost bottom={desktop ? 104 : 62 + bottomPadding + 88} />
  </>;
  const openSearch = () => setSearchOpen(true);

  if (!desktop) return <SearchContext.Provider value={openSearch}><View style={{ flex: 1 }}>{tabs}{overlay}</View></SearchContext.Provider>;

  const activePillar = PILLARS[pillarForPath(pathname)];
  return <SearchContext.Provider value={openSearch}><View style={{ flex: 1, backgroundColor: C.paper }}>
    <View style={binderHeader}>
      <View style={binderInner}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingBottom: 12 }}>
          <BrandMark size={36} />
          {width >= 1180 ? <Text style={brandName}>Dá Conta</Text> : null}
        </View>
        <View accessibilityRole="tablist" style={{ flexDirection: "row", alignItems: "flex-end", gap: 3, flex: 1, minWidth: 0, marginLeft: 14 }}>
          {BINDER_TABS.map((t) => {
            const active = isActive(t.path, pathname);
            const p = PILLARS[t.pillar];
            return <Pressable key={t.path} accessibilityRole="tab" accessibilityState={{ selected: active }} aria-current={active ? "page" : undefined} accessibilityLabel={t.label} onPress={() => router.push(t.path as never)}
              style={({ hovered }: { pressed: boolean; hovered?: boolean }) => [binderTab, { paddingHorizontal: width >= 1280 ? 12 : 9, flexShrink: 1 }, active ? { backgroundColor: p.tab, paddingBottom: 13, borderColor: p.tab } : { borderTopColor: p.tab, backgroundColor: hovered ? p.soft : C.surface }]}>
              <View pointerEvents="none" style={{ flexDirection: "row", alignItems: "center", gap: 7 }}>
                
                <Text selectable={false} numberOfLines={1} style={[binderLabel, { color: active ? p.tabText : C.ink }]}>{t.label}</Text>
              </View>
            </Pressable>;
          })}
        </View>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 4, paddingBottom: 10 }}>
          {UTILITY_LINKS.map((u) => {
            const active = isActive(u.path, pathname);
            return <Pressable key={u.path} accessibilityRole="link" accessibilityLabel={u.label} aria-current={active ? "page" : undefined} onPress={() => router.push(u.path as never)}
              style={({ hovered }: { pressed: boolean; hovered?: boolean }) => [utilityBtn, active ? { backgroundColor: C.ink } : hovered ? { backgroundColor: C.surface } : null]}>
              <MaterialCommunityIcons name={u.icon} size={19} color={active ? "#FFFFFF" : C.muted} />
            </Pressable>;
          })}
          <Pressable onPress={() => updateData((c) => ({ ...c, themeMode: dark ? "light" : "dark", darkMode: !dark }))} accessibilityRole="switch" accessibilityState={{ checked: dark }} accessibilityLabel="Modo escuro"
            style={({ hovered }: { pressed: boolean; hovered?: boolean }) => [utilityBtn, hovered ? { backgroundColor: C.surface } : null]}>
            <MaterialCommunityIcons name={dark ? "weather-sunny" : "weather-night"} size={19} color={C.muted} />
          </Pressable>
        </View>
      </View>
      {/* A borda de cima da "folha" leva a cor da aba aberta, ligando a aba ao conteúdo. */}
      <View style={{ height: 4, backgroundColor: activePillar.tab }} />
    </View>
    <View style={{ flex: 1, minWidth: 0 }}>{tabs}{overlay}</View>
    <View style={{ position: "absolute", left: 24, bottom: 20, flexDirection: "row", alignItems: "center", gap: 10 }} pointerEvents="box-none">
      <CloudSyncBadge />
    </View>
  </View></SearchContext.Provider>;
}

function TabIcon({ name, pillar, color, on }: { name: Icon; pillar: Pillar; color: ColorValue; on: boolean }) {
  return <View style={{ alignItems: "center", gap: 4 }}>
    <View style={{ width: on ? 26 : 0, height: 4, borderRadius: 2, backgroundColor: PILLARS[pillar].tab, marginTop: -6 }} />
    <MaterialCommunityIcons name={on ? (name.replace("-outline", "") as Icon) : name} size={23} color={on ? PILLARS[pillar].text : color} />
  </View>;
}

function StorageRecoveryScreen({ message, onRetry, onRecover }: { message: string | null; onRetry: () => Promise<void>; onRecover: (() => Promise<void>) | null }) {
  const [retrying, setRetrying] = useState(false);
  const retry = async () => {
    setRetrying(true);
    try { await onRetry(); } finally { setRetrying(false); }
  };
  const recover = async () => {
    if (!onRecover) return;
    setRetrying(true);
    try { await onRecover(); } finally { setRetrying(false); }
  };
  return (
    <Page>
      <Header eyebrow="DÁ CONTA · RECUPERAÇÃO" title="Estamos protegendo seus dados." subtitle="A migração não foi aplicada." />
      <Card style={{ gap: 12 }}>
        <Text style={{ color: C.ink, fontFamily: SANS, fontSize: 13, lineHeight: 20 }}>{message ?? "Não foi possível ler os dados deste aparelho."}</Text>
        <Text style={{ color: C.muted, fontFamily: SANS, fontSize: 12, lineHeight: 18 }}>A cópia original permanece intacta. O app não vai substituir seus registros por uma estrutura vazia. Tente novamente; se o problema continuar, não apague os dados locais.</Text>
        <PrimaryButton title={retrying ? "Verificando os dados…" : "Tentar novamente"} icon="refresh" onPress={() => void retry()} disabled={retrying} />
        {onRecover ? <>
          <Text style={{ color: C.muted, fontFamily: SANS, fontSize: 12, lineHeight: 18 }}>Se o aviso continuar, dá para seguir usando o app: datas impossíveis são ajustadas e registros que não dá para aproveitar ficam de fora. A cópia original continua guardada no aparelho.</Text>
          <PrimaryButton title="Continuar com os dados corrigidos" icon="check" onPress={() => void recover()} disabled={retrying} />
        </> : null}
      </Card>
    </Page>
  );
}

const binderHeader = { backgroundColor: C.paper, paddingTop: 14 };
const binderInner = { flexDirection: "row" as const, alignItems: "flex-end" as const, gap: 8, width: "100%" as const, maxWidth: 1240, alignSelf: "center" as const, paddingHorizontal: 24 };
const brandName = { color: C.ink, fontFamily: SERIF, fontSize: 21, fontWeight: "700" as const, letterSpacing: -0.3 };
const binderTab = { cursor: "pointer" as const, paddingHorizontal: 15, paddingTop: 10, paddingBottom: 10, borderTopLeftRadius: 12, borderTopRightRadius: 12, borderWidth: 1, borderBottomWidth: 0, borderColor: C.line, borderTopWidth: 4 };
const binderLabel = { fontFamily: SANS, fontSize: 13.5, fontWeight: "700" as const };
const utilityBtn = { width: 38, height: 38, borderRadius: 12, alignItems: "center" as const, justifyContent: "center" as const, cursor: "pointer" as const };
const fabStyle = { position: "absolute" as const, right: 18, width: 58, height: 58, borderRadius: 29, backgroundColor: C.green, alignItems: "center" as const, justifyContent: "center" as const, shadowColor: "#000", shadowOpacity: 0.16, shadowRadius: 8, shadowOffset: { width: 0, height: 3 }, elevation: 5 };
