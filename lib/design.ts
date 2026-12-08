import { Platform } from "react-native";

// Atualização visual 08/12/2026 (feedback do Erick: interno "muito brilhoso", parado e
// com informação demais): superfícies calmas na identidade do Dá Conta — verde escuro,
// creme e amarelo sol. Cor forte só onde significa ação ou estado; nada de brilho gratuito.
// Os nomes green/blue continuam por compatibilidade: green = cor principal, blue = cor de apoio.
const BASE = {
  paper: "#E9E6DE",
  surface: "#FFFFFF",
  surfaceRaised: "#FFFDF8",
  ink: "#16241D",
  inkSoft: "#2C3E35",
  // Contraste AA (WCAG): claro 5,00:1 no paper / 5,35:1 na surface / 4,61:1 no greenSoft.
  // Modo escuro web é inversão (invert 0.92 + hue-rotate 180 em lib/web-effects.ts):
  // muted vira #8892A7 sobre paper #1A1B1E (5,51:1) e surface #141414 (5,89:1) — acima de 4,5:1, sem ajuste.
  muted: "#5C6B62",
  green: "#14624A",
  greenDark: "#0E4A3B",
  greenDeep: "#0B2E23",
  greenSoft: "#E3EFE7",
  success: "#12805C",
  successDark: "#0B5C42",
  successSoft: "#E2F3EC",
  violet: "#2F6F9F",
  violetDark: "#245A83",
  violetSoft: "#E6EEF4",
  navy: "#0B2E23",
  electric: "#1C8366",
  mint: "#3FA37C",
  sun: "#F2C230",
  sunSoft: "#FFF3C4",
  coral: "#E27A5E",
  coralSoft: "#F9ECE7",
  amber: "#C89A3C",
  amberSoft: "#F7F0DF",
  line: "#D8D2C4",
  // Palco (redesign 08/12/2026 noite): grafite quente, sem brilho, para a cena do dia e o dock.
  stage: "#15181D",
  stageSoft: "#22262E",
  stageLine: "#343A44",
  shadow: "#20302A",
  danger: "#B94B42",
  dangerSoft: "#FBECE9",
  blue: "#2F6F9F",
  blueDark: "#245A83",
  blueSoft: "#E6EEF4",
  // Versões "de texto" das cores de função: as originais (âmbar 2,4:1 e coral 2,7:1 no papel)
  // não passam no WCAG AA como texto. Fundos e ícones grandes usam as originais; texto usa estas.
  amberText: "#8A6414", // 4,9:1 no papel
  coralText: "#B4513A", // 4,6:1 no papel
  blueText: "#245A83", // azul de texto, AA no papel claro
};

/**
 * Cada pilar tem uma cor fixa, usada na aba, no traço do título e nos destaques.
 * Azul = hoje/ações · Roxo = dinheiro · Verde = rotina/saúde · Âmbar = prazos/tarefas.
 * Coral fica de fora de propósito: só aparece para atraso e erro.
 */
export type Pillar = "today" | "money" | "routine" | "tasks" | "notes" | "neutral";
export const PILLARS: Record<Pillar, { tab: string; tabText: string; text: string; soft: string; label: string }> = {
  today: { tab: BASE.green, tabText: "#FFFFFF", text: BASE.greenDark, soft: BASE.greenSoft, label: "Hoje" },
  money: { tab: BASE.blue, tabText: "#FFFFFF", text: BASE.blueText, soft: BASE.blueSoft, label: "Dinheiro" },
  routine: { tab: BASE.success, tabText: "#FFFFFF", text: BASE.successDark, soft: BASE.successSoft, label: "Rotina" },
  tasks: { tab: BASE.amber, tabText: BASE.ink, text: BASE.amberText, soft: BASE.amberSoft, label: "Tarefas" },
  notes: { tab: "#5C6B62", tabText: "#FFFFFF", text: "#3E5548", soft: "#E9EDE4", label: "Anotações" },
  neutral: { tab: BASE.ink, tabText: "#FFFFFF", text: BASE.ink, soft: "#E9EDE4", label: "" },
};

/** Qual pilar cada rota usa (a cor da aba e do título). */
export function pillarForPath(pathname: string): Pillar {
  if (pathname === "/" || pathname === "") return "today";
  if (pathname.startsWith("/finance") || pathname.startsWith("/insights") || pathname.startsWith("/planilha")) return "money";
  if (pathname.startsWith("/habits")) return "routine";
  if (pathname.startsWith("/tasks") || pathname.startsWith("/reminders")) return "tasks";
  if (pathname.startsWith("/notes")) return "notes";
  return "neutral";
}

export type Palette = { id: string; name: string; primary: string; secondary: string; paper: string };

/** Paletas prontas: o usuário escolhe em Configurações › Aparência. */
export const PALETTES: Palette[] = [
  { id: "nyvo", name: "Verde e creme (padrão)", primary: "#14624A", secondary: "#2F6F9F", paper: "#F6F3EA" },
  { id: "verde", name: "Verde Dá Conta", primary: "#14745B", secondary: "#2F6F9F", paper: "#F4F1E8" },
  { id: "ocean", name: "Oceano", primary: "#1F6FB2", secondary: "#14918B", paper: "#F3F6F9" },
  { id: "violet", name: "Violeta", primary: "#6A4BC4", secondary: "#B4497F", paper: "#F6F4FA" },
  { id: "rose", name: "Rosa", primary: "#C2416F", secondary: "#7A55B8", paper: "#FBF4F6" },
  { id: "sunset", name: "Pôr do sol", primary: "#C8582B", secondary: "#B9851B", paper: "#FBF6F1" },
  { id: "forest", name: "Floresta", primary: "#3E6B2F", secondary: "#8A6B2E", paper: "#F5F4EC" },
  { id: "graphite", name: "Grafite", primary: "#34404A", secondary: "#5A7A8C", paper: "#F4F4F2" },
];

export const THEME_STORAGE_KEY = "nyvo.theme";
export type ThemeChoice = { palette: string; primary?: string; secondary?: string; v?: number };

const hex = (v: string) => /^#[0-9a-fA-F]{6}$/.test(v);
function mix(a: string, b: string, t: number) {
  const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16));
  const pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
  return "#" + pa.map((x, i) => Math.round(x + (pb[i] - x) * t).toString(16).padStart(2, "0")).join("").toUpperCase();
}

export function resolvePalette(choice: ThemeChoice | null): Palette {
  const preset = PALETTES.find((p) => p.id === choice?.palette) ?? PALETTES[0];
  if (choice?.palette === "custom" && choice.primary && hex(choice.primary)) {
    const secondary = choice.secondary && hex(choice.secondary) ? choice.secondary : mix(choice.primary, "#3478A9", 0.5);
    return { id: "custom", name: "Personalizada", primary: choice.primary.toUpperCase(), secondary: secondary.toUpperCase(), paper: mix(choice.primary, "#FAF9F6", 0.95) };
  }
  return preset;
}

export function paletteColors(p: Palette) {
  return {
    paper: p.paper,
    green: p.primary,
    greenDark: mix(p.primary, "#000000", 0.28),
    greenDeep: mix(p.primary, "#000000", 0.48),
    greenSoft: mix(p.primary, "#FFFFFF", 0.89),
    blue: p.secondary,
    blueDark: mix(p.secondary, "#000000", 0.28),
    blueSoft: mix(p.secondary, "#FFFFFF", 0.9),
    violet: p.secondary,
    violetDark: mix(p.secondary, "#000000", 0.28),
    violetSoft: mix(p.secondary, "#FFFFFF", 0.9),
  };
}

export function readThemeChoice(): ThemeChoice | null {
  try {
    if (typeof localStorage === "undefined") return null;
    const raw = localStorage.getItem(THEME_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ThemeChoice;
    // Correção 08/12/2026: escolhas antigas (sem versão) prendiam o app no visual anterior
    // e a atualização Premium+Futurista não aparecia. Elas voltam ao padrão novo uma vez;
    // quem quiser outra paleta escolhe de novo em Aparência (a escolha nova grava v: 2).
    return parsed.v === 2 ? parsed : null;
  } catch { return null; }
}

/** A paleta é lida antes de qualquer tela ser montada; ao trocar, o app recarrega com as novas cores. */
export const ACTIVE_PALETTE = resolvePalette(Platform.OS === "web" ? readThemeChoice() : null);
export const C = { ...BASE, ...paletteColors(ACTIVE_PALETTE) };

export function saveThemeChoice(choice: ThemeChoice) {
  try { localStorage.setItem(THEME_STORAGE_KEY, JSON.stringify({ ...choice, v: 2 })); } catch { /* sem armazenamento */ }
  if (Platform.OS === "web" && typeof window !== "undefined") window.location.reload();
}

export const SANS = Platform.select({ ios: "System", android: "sans-serif", default: "system-ui, -apple-system, BlinkMacSystemFont, Segoe UI, sans-serif" });
export const SERIF = Platform.select({ ios: "Georgia", android: "serif", default: "Georgia, serif" });

export const PRIORITY_LABELS = { low: "Baixa", medium: "Média", high: "Alta" } as const;
export const PRIORITY_COLORS = {
  low: { bg: C.greenSoft, text: C.greenDark },
  medium: { bg: C.amberSoft, text: C.amberText },
  high: { bg: C.coralSoft, text: C.danger },
} as const;
