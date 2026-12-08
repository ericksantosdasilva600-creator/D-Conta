import React, { useEffect, useSyncExternalStore } from "react";
import { Platform, Pressable, Text, View } from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { C, SANS } from "@/lib/design";
import { SlideIn } from "@/components/motion";

type Icon = React.ComponentProps<typeof MaterialCommunityIcons>["name"];
/** Botão opcional do aviso, como "Desfazer". */
export type ToastAction = { label: string; onPress: () => void };
type ToastState = { id: number; message: string; icon: Icon; ms: number; action?: ToastAction } | null;

let current: ToastState = null;
let timer: ReturnType<typeof setTimeout> | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

/** Mostra uma confirmação curta na parte de baixo da tela (ex.: "Gasto salvo."). Com `action`, o aviso ganha um botão (ex.: Desfazer) e fica mais tempo. */
export function toast(message: string, icon: Icon = "check-circle", ms = 2600, action?: ToastAction) {
  current = { id: Date.now(), message, icon, ms, action };
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => { current = null; emit(); }, ms);
  emit();
}

/** Fecha o aviso agora (por exemplo, depois de tocar em Desfazer). */
export function dismissToast() {
  if (timer) clearTimeout(timer);
  timer = null;
  current = null;
  emit();
}

function subscribe(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener); }; }
const snapshot = () => current;

/** Coloque uma vez no layout; mostra o toast atual acima da barra de navegação. */
export function ToastHost({ bottom }: { bottom: number }) {
  const state = useSyncExternalStore(subscribe, snapshot, snapshot);
  useEffect(() => {
    if (!state || Platform.OS === "web") return;
    void import("expo-haptics").then((h) => h.notificationAsync(h.NotificationFeedbackType.Success)).catch(() => undefined);
  }, [state]);
  if (!state) return null;
  const action = state.action;
  return (
    <View pointerEvents="box-none" style={[wrap, { bottom }]}>
      {/* Aviso sem botão não pode bloquear toques no que está embaixo; com botão, fica tocável. */}
      <View pointerEvents={action ? "auto" : "none"} style={{ width: "100%", alignItems: "center" }}>
        <SlideIn key={state.id} style={box}>
          {/* role alert = anúncio assertivo no leitor de tela; liveRegion alinhado a ele. */}
          <View accessibilityRole="alert" accessibilityLiveRegion="assertive" style={row}>
            <MaterialCommunityIcons name={state.icon} size={18} color="#FFFFFF" />
            <Text style={text}>{state.message}</Text>
          </View>
          {action ? <Pressable accessibilityRole="button" accessibilityLabel={`${action.label}: ${state.message}`} hitSlop={8} onPress={() => { dismissToast(); action.onPress(); }} style={actionBtn}><Text style={actionText}>{action.label}</Text></Pressable> : null}
        </SlideIn>
      </View>
    </View>
  );
}

const wrap = { position: "absolute" as const, left: 20, right: 20, alignItems: "center" as const, zIndex: 50 };
const row = { flex: 1, flexDirection: "row" as const, alignItems: "center" as const, gap: 9 };
const box = { width: "100%" as const, maxWidth: 520, paddingHorizontal: 15, paddingVertical: 13, borderRadius: 15, backgroundColor: C.ink, flexDirection: "row" as const, alignItems: "center" as const, gap: 9, zIndex: 50, shadowColor: "#000", shadowOpacity: 0.18, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: 8 };
const text = { flex: 1, color: "#FFFFFF", fontFamily: SANS, fontSize: 13, fontWeight: "700" as const };
const actionBtn = { minHeight: 44, justifyContent: "center" as const, paddingHorizontal: 10, borderRadius: 10, backgroundColor: "rgba(255,255,255,0.14)" };
const actionText = { color: "#A7E3CE", fontFamily: SANS, fontSize: 13, fontWeight: "800" as const };
