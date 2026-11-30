export function money(value: number, currency = "BRL") {
  try {
    return new Intl.NumberFormat("pt-BR", { style: "currency", currency, maximumFractionDigits: 2 }).format(value);
  } catch {
    // Código de moeda inválido (ex.: vindo de um backup antigo) não pode derrubar a tela.
    return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 2 }).format(value);
  }
}

export function parseAmount(value: string, decimals = 2) {
  const normalized = value.trim().replace(/\s/g, "").replace(/^(-?)R\$/i, "$1").replace(/\.(?=\d{3}(?:\D|$))/g, "").replace(",", ".");
  if (!normalized) return NaN;
  const amount = Number(normalized);
  // Dinheiro tem no máximo centavos: "10,999" vira 11,00 em vez de ficar gravado com 3 casas.
  const factor = 10 ** decimals;
  return Number.isFinite(amount) ? Math.round((amount + Math.sign(amount) * Number.EPSILON * Math.max(1, Math.abs(amount))) * factor) / factor : NaN;
}

export function localDateKey(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export type DateFormatId = "text" | "numeric" | "compact";
/** Formatos de data que a pessoa pode escolher: "30 de nov", "30/11/2026" e "30/11". */
export const DATE_FORMAT_IDS: DateFormatId[] = ["text", "numeric", "compact"];

export function formatDateKey(value: string, format: DateFormatId = "text") {
  if (!value) return "Sem data";
  const key = value.slice(0, 10);
  const parts = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key);
  if (parts && format === "numeric") return `${parts[3]}/${parts[2]}/${parts[1]}`;
  if (parts && format === "compact") return `${parts[3]}/${parts[2]}`;
  const date = new Date(`${key}T12:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("pt-BR", { day: "numeric", month: "short" }).format(date).replace(".", "");
}

// O formato escolhido vale para o app todo: o provedor dos dados atualiza este valor quando a preferência muda.
let currentDateFormat: DateFormatId = "text";
export function setDateFormat(format: DateFormatId) { currentDateFormat = format; }

export function displayDate(value: string) {
  return formatDateKey(value, currentDateFormat);
}

/** Soma (ou tira) dias de uma data AAAA-MM-DD, sem se perder com horário de verão. */
export function shiftDateKey(key: string, days: number) {
  const date = new Date(`${key.slice(0, 10)}T12:00:00`);
  date.setDate(date.getDate() + days);
  return localDateKey(date);
}

/** Quantos dias vão de uma data até a outra (negativo se a segunda for anterior). */
export function daysBetweenKeys(from: string, to: string) {
  const [fy, fm, fd] = from.slice(0, 10).split("-").map(Number);
  const [ty, tm, td] = to.slice(0, 10).split("-").map(Number);
  return Math.round((Date.UTC(ty, tm - 1, td) - Date.UTC(fy, fm - 1, fd)) / 86400000);
}

export function createId() {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
}

export function daysUntil(value: string) {
  if (!value) return null;
  const due = new Date(`${value.slice(0, 10)}T00:00:00`);
  if (Number.isNaN(due.getTime())) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.round((due.getTime() - today.getTime()) / 86400000);
}

export function isValidDateKey(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T12:00:00`);
  return !Number.isNaN(date.getTime()) && localDateKey(date) === value;
}

/** Dia local (AAAA-MM-DD) de um horário salvo em ISO/UTC; datas sem horário ficam como estão. */
export function localDayOf(value: string) {
  if (!value) return "";
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value.slice(0, 10) : localDateKey(date);
}
