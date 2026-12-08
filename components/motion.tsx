import React, { useEffect, useRef, useState } from "react";
import { AccessibilityInfo, Animated, Easing, Platform, View, type ViewStyle } from "react-native";
import Svg, { Path } from "react-native-svg";

// Camada de movimento do Dá Conta (pedido do Erick em 08/12/2026: interativo, transições,
// efeito 3D, fluidez tipo 120 Hz). Regras de desempenho: animar só transform/opacity
// (e stroke-dashoffset no gráfico), requestAnimationFrame, nada de layout/width/top,
// sem blur em loop, will-change só durante a interação. A frequência real depende do
// aparelho/navegador — o código só não pode ser o gargalo.
const native = Platform.OS !== "web";
let reduceMotion = false;
void AccessibilityInfo.isReduceMotionEnabled?.().then((v) => { reduceMotion = v; }).catch(() => undefined);
if (Platform.OS === "web" && typeof window !== "undefined" && window.matchMedia) {
  try { reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch { /* ignora */ }
}
export const prefersReducedMotion = () => reduceMotion;
const EASE = Easing.bezier(0.22, 1, 0.36, 1);

/** Barra de progresso que enche deslizando (scaleX, sem animar largura). */
export function AnimatedProgress({ value, max, height = 8, color, track }: { value: number; max: number; height?: number; color: string; track: string }) {
  const pct = max ? Math.min(1, value / max) : 0;
  const [anim] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (reduceMotion) { anim.setValue(pct); return; }
    const a = Animated.timing(anim, { toValue: pct, duration: 700, easing: EASE, useNativeDriver: native });
    a.start();
    return () => a.stop();
  }, [pct, anim]);
  return (
    <Animated.View accessibilityRole="progressbar" accessibilityValue={{ min: 0, max, now: value, text: `${Math.round(pct * 100)}%` }} style={{ height, borderRadius: height / 2, backgroundColor: track, overflow: "hidden" }}>
      <Animated.View style={{ height, width: "100%", borderRadius: height / 2, backgroundColor: color, transform: [{ scaleX: anim }], transformOrigin: "0% 50%" } as ViewStyle} />
    </Animated.View>
  );
}

/** Pulinho com mola quando `active` vira verdadeiro (ex.: marcar hábito). */
export function Pop({ active, children, style }: { active: boolean; children: React.ReactNode; style?: ViewStyle }) {
  const [scale] = useState(() => new Animated.Value(1));
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    if (!active || reduceMotion) return;
    scale.setValue(0.55);
    Animated.spring(scale, { toValue: 1, friction: 3.5, tension: 220, useNativeDriver: native }).start();
  }, [active, scale]);
  return <Animated.View style={[style, { transform: [{ scale }] }]}>{children}</Animated.View>;
}

/** Entra subindo com fade (toast e afins). */
export function SlideIn({ children, style, from = 16 }: { children: React.ReactNode; style?: ViewStyle | ViewStyle[]; from?: number }) {
  const [v] = useState(() => new Animated.Value(reduceMotion ? 1 : 0));
  useEffect(() => {
    if (reduceMotion) return;
    Animated.timing(v, { toValue: 1, duration: 320, easing: EASE, useNativeDriver: native }).start();
  }, [v]);
  const translateY = v.interpolate({ inputRange: [0, 1], outputRange: [from, 0] });
  return <Animated.View style={[style, { opacity: v, transform: [{ translateY }] }]}>{children}</Animated.View>;
}

/**
 * Entrada em cascata: sobe, cresce de leve e aparece. `delay` escalona os cards
 * da Visão geral para a tela "montar" na frente da pessoa, como nos vídeos.
 */
export function Rise({ children, delay = 0, style, from = 18 }: { children: React.ReactNode; delay?: number; style?: ViewStyle | ViewStyle[]; from?: number }) {
  const [v] = useState(() => new Animated.Value(reduceMotion ? 1 : 0));
  useEffect(() => {
    if (reduceMotion) return;
    const a = Animated.timing(v, { toValue: 1, duration: 440, delay, easing: EASE, useNativeDriver: native });
    a.start();
    return () => a.stop();
  }, [v, delay]);
  const translateY = v.interpolate({ inputRange: [0, 1], outputRange: [from, 0] });
  const scale = v.interpolate({ inputRange: [0, 1], outputRange: [0.965, 1] });
  return <Animated.View style={[style, { opacity: v, transform: [{ translateY }, { scale }] }]}>{children}</Animated.View>;
}

/** Transição de tela: cada troca de módulo entra com fade + deslize + leve escala. */
const ROUTE_ORDER = ["/", "/finance", "/habits", "/tasks", "/notes", "/insights", "/planilha", "/ferramentas", "/reminders", "/plans", "/support", "/settings", "/more"];
export function ScreenEnter({ trigger, children, style }: { trigger: string; children: React.ReactNode; style?: ViewStyle | ViewStyle[] }) {
  const [v] = useState(() => new Animated.Value(reduceMotion ? 1 : 0));
  const prev = useRef<string | null>(null);
  const dir = useRef(1);
  useEffect(() => {
    const from = prev.current;
    if (from !== null && from !== trigger) {
      const a = ROUTE_ORDER.indexOf(from), b = ROUTE_ORDER.indexOf(trigger);
      dir.current = a >= 0 && b >= 0 && b < a ? -1 : 1; // voltar desliza para o outro lado
    }
    prev.current = trigger;
    if (reduceMotion) { v.setValue(1); return; }
    v.setValue(0);
    const anim = Animated.timing(v, { toValue: 1, duration: 380, easing: EASE, useNativeDriver: native });
    anim.start();
    return () => anim.stop();
  }, [trigger, v]);
  const d = dir.current;
  const translateX = v.interpolate({ inputRange: [0, 1], outputRange: [34 * d, 0] });
  const translateY = v.interpolate({ inputRange: [0, 1], outputRange: [10, 0] });
  const scale = v.interpolate({ inputRange: [0, 1], outputRange: [0.985, 1] });
  const rotateY = v.interpolate({ inputRange: [0, 1], outputRange: [`${3.5 * d}deg`, "0deg"] });
  return <Animated.View style={[style, { opacity: v, transform: [{ perspective: 1100 }, { translateX }, { translateY }, { rotateY }, { scale }] }]}>{children}</Animated.View>;
}

/** Número que conta até o valor real (KPI). Nunca inventa: termina no valor exato. */
export function CountUp({ value, format, duration = 700 }: { value: number; format: (n: number) => string; duration?: number }) {
  const [shown, setShown] = useState(reduceMotion ? value : 0);
  const fromRef = useRef(0);
  useEffect(() => {
    if (reduceMotion) { setShown(value); fromRef.current = value; return; }
    const from = fromRef.current;
    if (from === value) { setShown(value); return; }
    let raf = 0;
    const start = performance.now();
    const tick = (t: number) => {
      const p = Math.min(1, (t - start) / duration);
      const eased = 1 - Math.pow(1 - p, 4);
      setShown(from + (value - from) * eased);
      if (p < 1) raf = requestAnimationFrame(tick);
      else { fromRef.current = value; setShown(value); }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, duration]);
  return <>{format(shown)}</>;
}

/** Progresso 0→1 com rAF para desenhar o gráfico (linha/área) ao entrar e ao trocar o período. */
export function useDrawProgress(deps: unknown[], duration = 950): number {
  const [p, setP] = useState(reduceMotion ? 1 : 0);
  useEffect(() => {
    if (reduceMotion) { setP(1); return; }
    let raf = 0;
    const start = performance.now();
    const tick = (t: number) => {
      const raw = Math.min(1, (t - start) / duration);
      setP(1 - Math.pow(1 - raw, 3));
      if (raw < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return p;
}

/**
 * Cartão 3D: no computador inclina seguindo o ponteiro com brilho que acompanha;
 * no celular, apertar afunda com escala/profundidade (sem depender de hover).
 */
export function Tilt({ children, style, max = 3.5, radius = 22 }: { children: React.ReactNode; style?: ViewStyle | ViewStyle[]; max?: number; radius?: number }) {
  const rx = useRef(new Animated.Value(0)).current;
  const ry = useRef(new Animated.Value(0)).current;
  const press = useRef(new Animated.Value(1)).current;
  const shineX = useRef(new Animated.Value(-160)).current;
  const shineO = useRef(new Animated.Value(0)).current;
  const size = useRef({ w: 1, h: 1 });
  const springTo = (x: number, y: number) => {
    Animated.spring(rx, { toValue: x, friction: 7, tension: 160, useNativeDriver: native }).start();
    Animated.spring(ry, { toValue: y, friction: 7, tension: 160, useNativeDriver: native }).start();
  };
  const webProps = Platform.OS === "web" && !reduceMotion ? {
    onPointerMove: (e: { nativeEvent: { offsetX?: number; offsetY?: number } }) => {
      const { offsetX = 0, offsetY = 0 } = e.nativeEvent;
      const px = Math.min(1, Math.max(0, offsetX / size.current.w));
      const py = Math.min(1, Math.max(0, offsetY / size.current.h));
      springTo((0.5 - py) * max * 2, (px - 0.5) * max * 2);
      shineX.setValue(px * size.current.w - 90);
      Animated.timing(shineO, { toValue: 0.05, duration: 160, useNativeDriver: native }).start();
    },
    onPointerLeave: () => { springTo(0, 0); Animated.timing(shineO, { toValue: 0, duration: 260, useNativeDriver: native }).start(); },
  } : {};
  return (
    <Animated.View
      {...webProps}
      onLayout={(e) => { size.current = { w: e.nativeEvent.layout.width || 1, h: e.nativeEvent.layout.height || 1 }; }}
      onTouchStart={() => { if (!reduceMotion) Animated.spring(press, { toValue: 0.975, friction: 6, tension: 240, useNativeDriver: native }).start(); }}
      onTouchEnd={() => Animated.spring(press, { toValue: 1, friction: 5, tension: 200, useNativeDriver: native }).start()}
      style={[style, { borderRadius: radius, transform: [{ perspective: 900 }, { rotateX: rx.interpolate({ inputRange: [-max, max], outputRange: [`${-max}deg`, `${max}deg`] }) }, { rotateY: ry.interpolate({ inputRange: [-max, max], outputRange: [`${-max}deg`, `${max}deg`] }) }, { scale: press }] }]}
    >
      {children}
      <Animated.View pointerEvents="none" style={{ position: "absolute", top: -40, bottom: -40, width: 130, borderRadius: 65, backgroundColor: "#FFFFFF", opacity: shineO, transform: [{ translateX: shineX }, { rotate: "18deg" }] }} />
    </Animated.View>
  );
}

/** Check que se desenha (stroke-dashoffset) quando o hábito/tarefa é marcado. */
export function CheckDraw({ active, size = 22, color = "#FFFFFF" }: { active: boolean; size?: number; color?: string }) {
  const p = useDrawProgress([active], 380);
  const len = 30;
  if (!active) return null;
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d="M4.5 12.5 L9.5 17.5 L19.5 6.5" fill="none" stroke={color} strokeWidth={3.2} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={len} strokeDashoffset={len * (1 - p)} />
    </Svg>
  );
}

/** Flutuação lenta e contínua (brilhos de fundo, FAB) — só transform, sem custo de layout. */
export function Float({ children, style, distance = 10, duration = 5200, interactive = false }: { children: React.ReactNode; style?: ViewStyle | ViewStyle[]; distance?: number; duration?: number; interactive?: boolean }) {
  const [v] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (reduceMotion) return;
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(v, { toValue: 1, duration, easing: Easing.inOut(Easing.sin), useNativeDriver: native }),
      Animated.timing(v, { toValue: 0, duration, easing: Easing.inOut(Easing.sin), useNativeDriver: native }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [v, duration]);
  const translateY = v.interpolate({ inputRange: [0, 1], outputRange: [0, -distance] });
  const translateX = v.interpolate({ inputRange: [0, 1], outputRange: [0, distance * 0.6] });
  return <Animated.View pointerEvents={interactive ? "auto" : "none"} style={[style, { transform: [{ translateY }, { translateX }] }]}>{children}</Animated.View>;
}

/** Sem brilho de fundo: o Erick pediu superfícies calmas. Mantido como no-op por compatibilidade. */
export function AmbientGlow() {
  return null;
}
