import { Platform } from "react-native";

/**
 * Funil anônimo (Google Analytics): só o nome fixo do passo.
 * Nunca enviar valores, conteúdo de registros, nome ou e-mail.
 * Ver site-static/privacidade.html.
 */
export type FunnelEvent = "onboarding_concluido" | "primeiro_registro";

export function trackFunnel(event: FunnelEvent) {
  if (Platform.OS !== "web" || typeof window === "undefined") return;
  try {
    const gtag = (window as unknown as { gtag?: (...args: unknown[]) => void }).gtag;
    if (typeof gtag === "function") gtag("event", event);
  } catch {
    // Medição nunca pode quebrar o app.
  }
}
