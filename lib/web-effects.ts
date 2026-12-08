import { playSound } from "@/lib/sound-player";
import { useEffect, useRef, useState } from "react";
import { AppState, Platform } from "react-native";
import type { AppData } from "@/lib/app-data";
import { eventsBetween } from "@/lib/reminders";
import { msUntilNextChange, periodKey } from "@/lib/today";

/** "auto" acompanha o modo escuro do aparelho (e muda junto se a pessoa trocar com o app aberto). */
export function useSystemDark() {
  const query = typeof window !== "undefined" && window.matchMedia ? window.matchMedia("(prefers-color-scheme: dark)") : null;
  const [dark, setDark] = useState(() => query?.matches ?? false);
  useEffect(() => {
    if (!query) return;
    const onChange = (e: MediaQueryListEvent) => setDark(e.matches);
    query.addEventListener?.("change", onChange);
    return () => query.removeEventListener?.("change", onChange);
  }, [query]);
  return dark;
}

export function resolveDark(mode: "auto" | "light" | "dark", systemDark: boolean) {
  return mode === "dark" || (mode === "auto" && systemDark);
}

/** Modo escuro no site (camada Futurista): azul-marinho quase preto, preservando azul/roxo da marca. */
export function useWebDarkMode(enabled: boolean) {
  useEffect(() => {
    if (Platform.OS !== "web" || typeof document === "undefined") return;
    const id = "nyvo-dark-style";
    if (!document.getElementById(id)) {
      const style = document.createElement("style");
      style.id = id;
      style.textContent = "html.nyvo-dark{background:#060A1C!important}html.nyvo-dark body{filter:invert(0.92) hue-rotate(180deg);background:#F6F7FB!important;min-height:100%}html.nyvo-dark img,html.nyvo-dark video{filter:invert(1) hue-rotate(180deg)}";
      document.head.appendChild(style);
    }
    document.documentElement.classList.toggle("nyvo-dark", enabled);
    document.documentElement.setAttribute("data-theme", enabled ? "dark" : "light");
    document.documentElement.style.colorScheme = enabled ? "dark" : "light";
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", enabled ? "#060A1C" : "#3157D5");
  }, [enabled]);
}

export function notificationsSupported() {
  return Platform.OS === "web" && typeof window !== "undefined" && "Notification" in window;
}

export async function showSystemNotification(title: string, body: string, tag?: string) {
  if (!notificationsSupported() || Notification.permission !== "granted") return false;
  try {
    const reg = "serviceWorker" in navigator ? await navigator.serviceWorker.getRegistration() : undefined;
    if (reg) await reg.showNotification(title, { body, icon: "icon-192.png", badge: "icon-192.png", tag });
    else new Notification(title, { body, tag });
    return true;
  } catch { return false; }
}

const LAST_KEY = "nyvo.reminders.last-check";
const FIRED_KEY = "nyvo.reminders.fired";

/**
 * Relógio dos lembretes no site: a cada 15 s verifica o que deveria ter tocado.
 * Avisos perdidos enquanto o Dá Conta estava fechado (até 6 h) aparecem ao abrir.
 */
export function useReminderScheduler(data: AppData, onFire: (title: string, body: string) => void, ready = true) {
  const dataRef = useRef(data);
  const fireRef = useRef(onFire);
  useEffect(() => { dataRef.current = data; fireRef.current = onFire; });
  useEffect(() => {
    // Só começa depois de carregar os dados salvos; senão o primeiro tick grava "agora" e apaga a janela de avisos perdidos.
    if (!ready || Platform.OS !== "web" || typeof window === "undefined") return;
    const read = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
    const write = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* sem armazenamento */ } };
    const tick = () => {
      const now = new Date();
      const saved = Number(read(LAST_KEY));
      const from = new Date(Math.max(saved || now.getTime() - 20000, now.getTime() - 6 * 3600000));
      write(LAST_KEY, String(now.getTime()));
      if (from >= now) return;
      let fired: string[] = [];
      try { const parsed: unknown = JSON.parse(read(FIRED_KEY) || "[]"); fired = Array.isArray(parsed) ? parsed.filter((k): k is string => typeof k === "string") : []; } catch { fired = []; }
      const events = eventsBetween(dataRef.current, from, now, 50).filter((e) => !fired.includes(e.key));
      if (!events.length) return;
      write(FIRED_KEY, JSON.stringify([...fired, ...events.map((e) => e.key)].slice(-400)));
      const system = dataRef.current.browserNotifications;
      if (events.length > 3) {
        const body = events.slice(-4).map((e) => `${e.title}: ${e.body}`).join("\n");
        if (system) void showSystemNotification(`Dá Conta · ${events.length} lembretes`, body, "nyvo-batch");
        fireRef.current(`${events.length} lembretes`, events.slice(-2).map((e) => e.title).join(", "));
        return;
      }
      void playSound(events[events.length - 1].sound);
      for (const e of events) {
        if (system) void showSystemNotification(e.title, e.body, e.key);
        fireRef.current(e.title, e.body);
      }
    };
    tick();
    const id = setInterval(tick, 15000);
    const onVisible = () => { if (document.visibilityState === "visible") tick(); };
    document.addEventListener("visibilitychange", onVisible);
    return () => { clearInterval(id); document.removeEventListener("visibilitychange", onVisible); };
  }, [ready]);
}

/**
 * A hora de agora, atualizada sozinha na virada do dia e quando a saudação troca (5h, 12h, 18h),
 * e quando a pessoa volta para a aba ou o celular acorda. Só desenha de novo se o dia ou a saudação mudou.
 */
export function useNow(): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const refresh = () => setNow((prev) => { const next = new Date(); return periodKey(prev) === periodKey(next) ? prev : next; });
    const schedule = () => { if (timer) clearTimeout(timer); timer = setTimeout(() => { refresh(); schedule(); }, msUntilNextChange()); };
    const onWake = () => { if (typeof document === "undefined" || document.visibilityState === "visible") { refresh(); schedule(); } };
    schedule();
    // No celular "window" existe mas não tem addEventListener: lá quem avisa que o app voltou é o AppState.
    if (Platform.OS !== "web" || typeof document === "undefined" || typeof window === "undefined" || typeof window.addEventListener !== "function") {
      const sub = AppState.addEventListener("change", (state) => { if (state === "active") { refresh(); schedule(); } });
      return () => { if (timer) clearTimeout(timer); sub.remove(); };
    }
    document.addEventListener("visibilitychange", onWake);
    window.addEventListener("focus", onWake);
    return () => {
      if (timer) clearTimeout(timer);
      document.removeEventListener("visibilitychange", onWake);
      window.removeEventListener("focus", onWake);
    };
  }, []);
  return now;
}
