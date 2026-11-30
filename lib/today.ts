import { localDateKey } from "./format";

/** "segunda-feira, 30 de novembro": o dia por extenso, no relógio do aparelho. */
export function dayLabel(date: Date) {
  return new Intl.DateTimeFormat("pt-BR", { weekday: "long", day: "numeric", month: "long" }).format(date);
}

/** A saudação muda às 5h, 12h e 18h. */
const GREETING_HOURS = [5, 12, 18];

/** Muda quando vira o dia ou quando a saudação troca (Bom dia, Boa tarde, Boa noite). */
export function periodKey(date: Date) {
  const bucket = GREETING_HOURS.filter((h) => date.getHours() >= h).length;
  return `${localDateKey(date)}|${bucket}`;
}

/** Quanto falta para a próxima mudança que a tela precisa mostrar (virada do dia ou troca de saudação), com meio segundo de folga. */
export function msUntilNextChange(now = new Date()) {
  const marks = [...GREETING_HOURS, 24].map((h) => { const d = new Date(now); d.setHours(h, 0, 0, 0); return d.getTime(); });
  const next = marks.find((t) => t > now.getTime()) ?? now.getTime() + 3600000;
  return next - now.getTime() + 500;
}
