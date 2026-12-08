import { Redirect, Tabs, router, useGlobalSearchParams, usePathname } from "expo-router";
import { useEffect, useState } from "react";
import type { ComponentProps } from "react";
import { Animated, Platform, Pressable, ScrollView, Text, View, useWindowDimensions, type ColorValue } from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { HapticTab } from "@/components/haptic-tab";
import { BrandMark, Card, Header, LoadingState, Page, PrimaryButton, SearchContext } from "@/components/app-ui";
import { CloudSyncBadge } from "@/lib/cloud-sync";
import { useAppData } from "@/lib/app-data";
import { C, PILLARS, SANS, type Pillar } from "@/lib/design";
import { QuickAddModal } from "@/components/QuickAdd";
import { AppTour } from "@/components/AppTour";
import { AssistantSearch } from "@/components/AssistantSearch";
import { resolveDark, useReminderScheduler, useSystemDark, useWebDarkMode } from "@/lib/web-effects";
import { refreshLocalNotifications } from "@/lib/local-notifications";
import { ToastHost, toast } from "@/lib/toast";
import { Pop } from "@/components/motion";

type Icon = ComponentProps<typeof MaterialCommunityIcons>["name"];

/** Navegação principal no computador: cada área mantém a cor do seu pilar. */
const BINDER_TABS: { path: string; label: string; icon: Icon; pillar: Pillar; section?: string }[] = [
  { path: "/", label: "Visão geral", icon: "view-dashboard-outline", pillar: "today" },
  { path: "/finance", label: "Financeiro", icon: "wallet-outline", pillar: "money" },
  { path: "/finance", label: "Contas", icon: "calendar-alert", pillar: "money", section: "Contas fixas" },
  { path: "/finance", label: "Cartões", icon: "credit-card-outline", pillar: "money", section: "Cartão" },
  { path: "/habits", label: "Hábitos", icon: "heart-pulse", pillar: "routine" },
  { path: "/tasks", label: "Tarefas", icon: "checkbox-marked-circle-outline", pillar: "tasks" },
  { path: "/tasks", label: "Estudos", icon: "school-outline", pillar: "tasks", section: "Estudos" },
  { path: "/insights", label: "Relatórios", icon: "chart-box-outline", pillar: "money" },
  { path: "/notes", label: "Anotações", icon: "note-text-outline", pillar: "notes" },
  { path: "/planilha", label: "Planilha", icon: "table-large", pillar: "money" },
  { path: "/ferramentas", label: "Ferramentas", icon: "calculator-variant-outline", pillar: "money" },
];
/** Atalhos secundários da barra lateral. */
const UTILITY_LINKS: { path: string; label: string; icon: Icon }[] = [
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
  const searchParams = useGlobalSearchParams<{ section?: string }>();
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
  // Quem ainda não fez o onboarding pode abrir Configurações (conta) e Ajuda direto,
  // sem cair no onboarding: o link "Entrar / Criar conta" leva à conta em /settings.
  // O pathname do expo-router é o caminho da rota (sem query); a barra final é opcional.
  const openWithoutOnboarding = /(^|\/)(settings|support)\/?$/.test(pathname ?? "");
  if (!data.onboarded && !openWithoutOnboarding) return <Redirect href="/onboarding" />;

  const inMore = MORE_PATHS.some((p) => isActive(p, pathname));
  // Ícone da barra de baixo: a aba ativa ganha um traço na cor do pilar em cima do ícone (como a orelha de uma aba).
  const tabIcon = (name: Icon, pillar: Pillar, forceActive?: boolean) => function TabBarIcon({ color, focused }: { color: ColorValue; focused: boolean }) {
    return <TabIcon name={name} pillar={pillar} color={color} on={focused || !!forceActive} />;
  };
  const tabs = <Tabs tabBar={(props: any) => desktop ? null : <DarkDock {...props} inMore={inMore} bottomPadding={bottomPadding} />} screenOptions={{
    tabBarInactiveTintColor: C.muted,
    headerShown: false,
    tabBarButton: HapticTab,
    tabBarLabelStyle: { fontSize: 11, fontWeight: "800", marginTop: 1 },
    tabBarStyle: desktop ? { display: "none" } : { position: "absolute", left: 14, right: 14, bottom: Math.max(bottomPadding, 10), paddingTop: 8, paddingBottom: 8, height: 68, backgroundColor: C.surface, borderColor: C.line, borderWidth: 1, borderTopWidth: 1, borderRadius: 26, shadowColor: C.shadow, shadowOpacity: 0.12, shadowRadius: 16, shadowOffset: { width: 0, height: 6 }, elevation: 4 },
  }}>
    <Tabs.Screen name="index" options={{ title: "Visão geral", tabBarActiveTintColor: C.green, tabBarIcon: tabIcon("white-balance-sunny", "today") }} />
    <Tabs.Screen name="finance" options={{ title: "Financeiro", tabBarActiveTintColor: C.green, tabBarIcon: tabIcon("wallet-outline", "money") }} />
    <Tabs.Screen name="habits" options={{ title: "Hábitos", tabBarActiveTintColor: C.green, tabBarIcon: tabIcon("heart-outline", "routine") }} />
    <Tabs.Screen name="tasks" options={{ title: "Tarefas", tabBarActiveTintColor: C.green, tabBarIcon: tabIcon("checkbox-marked-circle-outline", "tasks") }} />
    <Tabs.Screen name="more" options={{ title: "Mais", tabBarActiveTintColor: C.green, tabBarLabelStyle: { fontSize: 11, fontWeight: "800", marginTop: 1, color: inMore ? C.green : C.muted }, tabBarIcon: tabIcon("dots-horizontal-circle-outline", "neutral", inMore) }} />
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
    {showFab ? <View style={{ position: "absolute", right: 18, bottom: desktop ? 28 : 92 + bottomPadding }}><Pressable onPress={() => setQuickOpen(true)} accessibilityRole="button" accessibilityLabel="Registrar gasto ou receita" style={({ pressed }) => [fabStyle, { position: "relative", right: 0, opacity: pressed ? 0.92 : 1, transform: [{ scale: pressed ? 0.9 : 1 }, { rotate: pressed ? "45deg" : "0deg" }] }]}>
      <MaterialCommunityIcons name="plus" size={28} color="#15181D" />
    </Pressable></View> : null}
    <AppTour />
    <AssistantSearch visible={searchOpen} onClose={() => setSearchOpen(false)} />
    <QuickAddModal visible={quickOpen} onClose={() => setQuickOpen(false)} onSaved={(message) => toast(message)} />
    <ToastHost bottom={desktop ? 104 : 168 + bottomPadding} />
  </>;
  const openSearch = () => setSearchOpen(true);

  if (!desktop) return <SearchContext.Provider value={openSearch}><View style={{ flex: 1 }}>{tabs}{overlay}</View></SearchContext.Provider>;

  return <SearchContext.Provider value={openSearch}><View style={desktopShell}>
    <View style={sidebar}>
      <View style={sidebarBrand}>
        <BrandMark size={44} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={brandName}>Dá Conta</Text>
          <Text style={brandTagline}>Você dá conta. A gente organiza.</Text>
        </View>
      </View>
      <Pressable onPress={() => setQuickOpen(true)} accessibilityRole="button" accessibilityLabel="Registrar gasto ou receita" style={({ hovered, pressed }: { hovered?: boolean; pressed: boolean }) => [sidebarQuick, { opacity: pressed ? 0.92 : 1, transform: [{ scale: pressed ? 0.96 : hovered ? 1.02 : 1 }], backgroundColor: hovered ? C.greenDark : C.green }]}>
        <MaterialCommunityIcons name="plus" size={20} color="#FFFFFF" />
        <Text style={sidebarQuickText}>Registro rápido</Text>
      </Pressable>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={sidebarScroll}>
        <Text style={sidebarSection}>MENU</Text>
        <View accessibilityRole="tablist" style={{ gap: 4 }}>
          {BINDER_TABS.map((t) => {
            const active = isActive(t.path, pathname) && (t.section ? searchParams.section === t.section : !(t.path === "/finance" || t.path === "/tasks") || !searchParams.section);
            const pillar = PILLARS[t.pillar];
            return <Pressable key={t.label} accessibilityRole="tab" accessibilityState={{ selected: active }} aria-current={active ? "page" : undefined} accessibilityLabel={t.label} onPress={() => router.push((t.section ? { pathname: t.path, params: { section: t.section } } : t.path) as never)}
              style={({ hovered, pressed }: { pressed: boolean; hovered?: boolean }) => [sidebarItem, { transform: [{ translateX: active ? 4 : hovered ? 2 : 0 }, { scale: pressed ? 0.97 : 1 }] }, active ? { backgroundColor: C.sun } : hovered ? { backgroundColor: C.stageSoft } : null]}>
              <Pop active={active}><View style={[sidebarIcon, { backgroundColor: active ? "rgba(21,24,29,0.14)" : C.stageSoft }]}>
                <MaterialCommunityIcons name={t.icon} size={19} color={active ? C.stage : "rgba(255,255,255,0.72)"} />
              </View></Pop>
              <Text selectable={false} numberOfLines={1} style={[sidebarLabel, active ? { color: C.stage, fontWeight: "800" } : null]}>{t.label}</Text>
              {active ? <View style={[sidebarDot, { backgroundColor: C.sun }]} /> : null}
            </Pressable>;
          })}
        </View>
        <Text style={[sidebarSection, { marginTop: 22 }]}>MAIS</Text>
        <View style={{ gap: 4 }}>
          {UTILITY_LINKS.map((u) => {
            const active = isActive(u.path, pathname);
            return <Pressable key={u.path} accessibilityRole="link" accessibilityLabel={u.label} aria-current={active ? "page" : undefined} onPress={() => router.push(u.path as never)}
              style={({ hovered, pressed }: { pressed: boolean; hovered?: boolean }) => [sidebarItem, { transform: [{ translateX: active ? 4 : hovered ? 2 : 0 }, { scale: pressed ? 0.97 : 1 }] }, active ? { backgroundColor: C.sun } : hovered ? { backgroundColor: C.stageSoft } : null]}>
              <View style={[sidebarIcon, { backgroundColor: active ? "rgba(21,24,29,0.14)" : C.stageSoft }]}>
                <MaterialCommunityIcons name={u.icon} size={19} color={active ? C.stage : "rgba(255,255,255,0.72)"} />
              </View>
              <Text selectable={false} numberOfLines={1} style={[sidebarLabel, active ? { color: C.stage, fontWeight: "800" } : null]}>{u.label}</Text>
            </Pressable>;
          })}
        </View>
      </ScrollView>
      <View style={sidebarFooter}>
        <Text style={{ color: "rgba(255,255,255,0.55)", fontFamily: SANS, fontSize: 11.5, lineHeight: 16 }}>4 áreas em um app só: finanças, hábitos e saúde, tarefas e estudos, organização pessoal.</Text>
        <CloudSyncBadge />
        <Pressable onPress={() => updateData((c) => ({ ...c, themeMode: dark ? "light" : "dark", darkMode: !dark }))} accessibilityRole="switch" accessibilityState={{ checked: dark }} accessibilityLabel="Modo escuro"
          style={({ hovered }: { pressed: boolean; hovered?: boolean }) => [sidebarTheme, hovered ? { backgroundColor: C.stageSoft } : null]}>
          <MaterialCommunityIcons name={dark ? "weather-sunny" : "weather-night"} size={18} color="rgba(255,255,255,0.72)" />
          <Text style={sidebarThemeText}>{dark ? "Modo claro" : "Modo escuro"}</Text>
        </Pressable>
      </View>
    </View>
    <View style={{ flex: 1, minWidth: 0 }}>{tabs}{overlay}</View>
  </View></SearchContext.Provider>;
}
function TabIcon({ name, pillar, color, on }: { name: Icon; pillar: Pillar; color: ColorValue; on: boolean }) {
  const [v] = useState(() => new Animated.Value(on ? 1 : 0));
  useEffect(() => { Animated.spring(v, { toValue: on ? 1 : 0, friction: 6, tension: 200, useNativeDriver: false }).start(); }, [on, v]);
  return <View style={{ width: 50, height: 34, alignItems: "center", justifyContent: "center" }}>
    <Animated.View pointerEvents="none" style={{ position: "absolute", width: 50, height: 34, borderRadius: 999, backgroundColor: C.greenSoft, opacity: v, transform: [{ scaleX: v.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] }) }, { scaleY: v.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] }) }] }} />
    <Animated.View style={{ transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [0, -2] }) }, { scale: v.interpolate({ inputRange: [0, 1], outputRange: [1, 1.12] }) }] }}>
      <MaterialCommunityIcons name={on ? (name.replace("-outline", "") as Icon) : name} size={23} color={on ? C.greenDark : color} />
    </Animated.View>
  </View>;
}


const DOCK_ITEMS: { name: string; label: string; icon: Icon }[] = [
  { name: "index", label: "Visão geral", icon: "white-balance-sunny" },
  { name: "finance", label: "Financeiro", icon: "wallet-outline" },
  { name: "habits", label: "Hábitos", icon: "heart-outline" },
  { name: "tasks", label: "Tarefas", icon: "checkbox-marked-circle-outline" },
  { name: "more", label: "Mais", icon: "dots-horizontal-circle-outline" },
];
/** Dock escuro que morfa: a aba ativa vira pílula amarela com nome; as outras ficam só ícone. */
function DarkDock({ state, navigation, inMore, bottomPadding }: any) {
  const current = state.routes[state.index]?.name as string;
  const activeName = DOCK_ITEMS.some((i) => i.name === current) ? current : inMore ? "more" : current;
  return (
    <View style={{ position: "absolute", left: 14, right: 14, bottom: Math.max(bottomPadding, 10), height: 68, borderRadius: 26, backgroundColor: C.stage, flexDirection: "row", alignItems: "center", paddingHorizontal: 8, gap: 4, shadowColor: "#000000", shadowOpacity: 0.28, shadowRadius: 18, shadowOffset: { width: 0, height: 8 }, elevation: 6 }}>
      {DOCK_ITEMS.map((item) => {
        const active = item.name === activeName;
        return (
          <Pressable key={item.name} accessibilityRole="tab" accessibilityState={{ selected: active }} accessibilityLabel={item.label}
            onPress={() => { const route = state.routes.find((r: any) => r.name === item.name); const event = navigation.emit({ type: "tabPress", target: route?.key, canPreventDefault: true }); if (!active && !event.defaultPrevented) navigation.navigate(item.name); }}
            style={({ pressed }: { pressed: boolean }) => [{ flex: active ? 2.1 : 1, height: 52, borderRadius: 20, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 7, backgroundColor: active ? C.sun : "transparent", transform: [{ scale: pressed ? 0.93 : 1 }] },
              Platform.OS === "web" ? ({ transitionProperty: "flex, background-color, transform", transitionDuration: "340ms", transitionTimingFunction: "cubic-bezier(0.22,1,0.36,1)" } as object) : null]}>
            <MaterialCommunityIcons name={(active ? item.icon.replace("-outline", "") : item.icon) as Icon} size={23} color={active ? C.stage : "rgba(255,255,255,0.72)"} />
            {active ? <Text numberOfLines={1} style={{ color: C.stage, fontFamily: SANS, fontSize: 12.5, fontWeight: "800" }}>{item.label}</Text> : null}
          </Pressable>
        );
      })}
    </View>
  );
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

const desktopShell = { flex: 1, flexDirection: "row" as const, backgroundColor: C.paper };
const sidebar = { width: 248, backgroundColor: C.stage, borderRightWidth: 0, paddingHorizontal: 18, paddingTop: 24, paddingBottom: 18, overflow: "hidden" as const };
const sidebarBrand = { flexDirection: "row" as const, alignItems: "center" as const, gap: 12, paddingHorizontal: 4, marginBottom: 22 };
const brandName = { color: "#FFFFFF", fontFamily: SANS, fontSize: 22, lineHeight: 26, fontWeight: "800" as const, letterSpacing: -0.55 };
const brandTagline = { color: "rgba(255,255,255,0.62)", fontFamily: SANS, fontSize: 11.5, lineHeight: 16, marginTop: 2 };
const sidebarQuick = { minHeight: 50, borderRadius: 16, flexDirection: "row" as const, alignItems: "center" as const, justifyContent: "center" as const, gap: 8, marginBottom: 24, cursor: "pointer" as const, shadowColor: "#000000", shadowOpacity: 0.16, shadowRadius: 16, shadowOffset: { width: 0, height: 7 } };
const sidebarQuickText = { color: "#FFFFFF", fontFamily: SANS, fontSize: 14, fontWeight: "800" as const };
const sidebarScroll = { paddingBottom: 18 };
const sidebarSection = { color: "rgba(255,255,255,0.45)", fontFamily: SANS, fontSize: 10.5, fontWeight: "800" as const, letterSpacing: 1.35, paddingHorizontal: 10, marginBottom: 8 };
const sidebarItem = { minHeight: 48, borderRadius: 15, paddingHorizontal: 9, flexDirection: "row" as const, alignItems: "center" as const, gap: 11, cursor: "pointer" as const };
const sidebarIcon = { width: 34, height: 34, borderRadius: 12, alignItems: "center" as const, justifyContent: "center" as const };
const sidebarLabel = { flex: 1, minWidth: 0, color: "rgba(255,255,255,0.78)", fontFamily: SANS, fontSize: 14, fontWeight: "700" as const };
const sidebarDot = { width: 7, height: 7, borderRadius: 4 };
const sidebarFooter = { borderTopWidth: 1, borderTopColor: C.stageLine, paddingTop: 14, gap: 10 };
const sidebarTheme = { minHeight: 42, borderRadius: 13, paddingHorizontal: 11, flexDirection: "row" as const, alignItems: "center" as const, gap: 9, cursor: "pointer" as const };
const sidebarThemeText = { color: "rgba(255,255,255,0.78)", fontFamily: SANS, fontSize: 13, fontWeight: "700" as const };
const fabStyle = { position: "absolute" as const, right: 18, width: 60, height: 60, borderRadius: 20, backgroundColor: C.sun, alignItems: "center" as const, justifyContent: "center" as const, shadowColor: C.shadow, shadowOpacity: 0.22, shadowRadius: 12, shadowOffset: { width: 0, height: 8 }, elevation: 7 };
