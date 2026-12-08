// Barulhinho discreto ao tocar dentro da plataforma (pedido do Erick em 08/12/2026).
// Só depois de um gesto da pessoa (pointerdown), volume baixo, sem som em digitação
// nem rolagem, e com opção de desativar em Configurações › Acessibilidade.
export const CLICK_SOUND_KEY = "nyvo.click-sound";

export function isClickSoundEnabled(): boolean {
  try {
    if (typeof localStorage === "undefined") return true;
    return localStorage.getItem(CLICK_SOUND_KEY) !== "off";
  } catch {
    return true;
  }
}

export function setClickSoundEnabled(enabled: boolean) {
  try {
    localStorage.setItem(CLICK_SOUND_KEY, enabled ? "on" : "off");
  } catch {
    /* sem armazenamento: vale só nesta sessão */
  }
}

let ctx: AudioContext | null = null;
let lastAt = 0;

/** Clique curto e suave (dois tons rápidos, envelope curto). Nunca lança erro. */
export function playClick() {
  if (typeof window === "undefined" || typeof document === "undefined") return;
  if (!isClickSoundEnabled()) return;
  const now = performance.now();
  if (now - lastAt < 70) return; // sem metralhadora em toques repetidos
  lastAt = now;
  try {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    ctx = ctx ?? new AC();
    if (ctx.state === "suspended") void ctx.resume();
    const t = ctx.currentTime;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.045, t + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
    const osc = ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.setValueAtTime(880, t);
    osc.frequency.exponentialRampToValueAtTime(620, t + 0.07);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.1);
  } catch {
    /* som é extra: a ação continua */
  }
}

let installed = false;

/**
 * Um único ouvinte global: clica em botões, abas, cartões clicáveis e links da
 * plataforma. Campos de texto, áreas de digitação e elementos desativados não
 * fazem som; rolagem também não (só pointerdown sobre algo clicável).
 */
export function installClickSound() {
  if (installed || typeof document === "undefined") return;
  installed = true;
  document.addEventListener(
    "pointerdown",
    (event) => {
      const target = event.target as Element | null;
      if (!target || typeof target.closest !== "function") return;
      if (target.closest("input, textarea, select, [contenteditable='true']")) return;
      const clickable = target.closest(
        "button, a[href], [role='button'], [role='tab'], [role='radio'], [role='checkbox'], [role='switch'], [role='link']",
      );
      if (!clickable) return;
      if (clickable.getAttribute("aria-disabled") === "true") return;
      // O próprio interruptor do som não clica: quem liga ouve a prévia, quem desliga não ouve nada.
      if ((clickable.getAttribute("aria-label") ?? "").includes("Som ao tocar")) return;
      playClick();
    },
    { capture: true, passive: true },
  );
}
