/**
 * Segundo cérebro: separa um "despejo" de ideias em tarefas, compromissos e anotações,
 * e remaneja tarefas atrasadas. Funções puras, sem IA e sem rede: tudo roda no aparelho.
 */
import type { Priority, Task } from "./app-data";
import { isValidDateKey } from "./format";

export type ItemKind = "tarefa" | "compromisso" | "anotacao";
export type BrainItem = { kind: ItemKind; title: string; text: string; date: string; time: string };

const pad = (n: number) => String(n).padStart(2, "0");
const keyOf = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parseKey = (k: string) => { const [y, m, d] = k.split("-").map(Number); return new Date(y, m - 1, d); };
const addDays = (k: string, n: number) => { const d = parseKey(k); d.setDate(d.getDate() + n); return keyOf(d); };
const fold = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

const WEEKDAYS: [RegExp, number][] = [
  [/\bdomingo\b/, 0], [/\bsegunda(-feira)?\b|\bseg\b/, 1], [/\bterca(-feira)?\b|\b(?:na|de|ate|pra|para|proxima)\s+ter\b/, 2], [/\bquarta(-feira)?\b|\bqua\b/, 3],
  [/\bquinta(-feira)?\b|\bqui\b/, 4], [/\bsexta(-feira)?\b|\bsex\b/, 5], [/\bsabado\b|\bsab\b/, 6],
];
const APPOINTMENT = /\b(reuniao|consulta|medic[oa]|dentista|aula|prova|entrevista|encontro|aniversario|festa|almoco com|jantar com|cafe com|voo|culto|missa|visita|call|exame|audiencia|formatura|casamento|show|jogo)\b/;
const TASK_START = /^(pagar|comprar|ligar|mandar|enviar|fazer|estudar|terminar|resolver|marcar|agendar|levar|buscar|pegar|limpar|lavar|renovar|cancelar|responder|entregar|arrumar|organizar|trocar|consertar|devolver|separar|revisar|ler|escrever|imprimir|passar|sacar|depositar|transferir|falar|preencher|assinar|tirar|lembrar|conferir|atualizar|instalar|criar|postar|gravar|treinar|ir)\b/;
const FILLER = /^(eu\s+)?(preciso|tenho que|tenho de|nao (posso )?esquecer de|lembrar de|lembra de|nao esquecer|tem que|devo)\s+/;

type Span = { start: number; end: number };

/** Acha data e hora em linguagem natural. Devolve também os trechos usados, para limpar o título. */
export function findWhen(line: string, today: string): { date: string; time: string; spans: Span[] } {
  line = line.normalize("NFC");
  const f = fold(line);
  const spans: Span[] = [];
  let date = ""; let time = "";
  const take = (re: RegExp, fn: (m: RegExpExecArray) => void) => {
    const m = re.exec(f); if (!m) return false;
    spans.push({ start: m.index, end: m.index + m[0].length }); fn(m); return true;
  };
  // Hora: "14h", "14h30", "14:30", "às 9", "as 9 horas"
  // "a 3" sozinho é quantidade ("mandar a 3 clientes"): só vale "a" com "h", "horas" ou ":mm".
  take(/\bas\s+(\d{1,2})(?:[:h](\d{2}))?\s*(?:h\b|horas?\b)?|\ba\s+(\d{1,2})(?:[:h](\d{2})\b|\s*(?:h\b|horas?\b))|\b(\d{1,2})(?:h(\d{2})?\b|:(\d{2})\b)/, (m) => {
    const h = Number(m[1] ?? m[3] ?? m[5]); const mi = Number(m[2] ?? m[4] ?? m[6] ?? m[7] ?? 0);
    if (h <= 23 && mi <= 59) time = `${pad(h)}:${pad(mi)}`;
  });
  const [ty, tm, td] = today.split("-").map(Number);
  if (!take(/\bdepois de amanha\b/, () => { date = addDays(today, 2); })
    && !take(/\bamanha\b/, () => { date = addDays(today, 1); })
    && !take(/\bhoje\b/, () => { date = today; })
    && !take(/\b(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b/, (m) => {
      const d = Number(m[1]); const mo = Number(m[2]); let y = m[3] ? Number(m[3]) : ty;
      if (y < 100) y += 2000;
      if (d < 1 || d > 31 || mo < 1 || mo > 12) return;
      let k = `${y}-${pad(mo)}-${pad(d)}`;
      if (!m[3] && k < today) k = `${y + 1}-${pad(mo)}-${pad(d)}`;
      // Só datas que existem (sem 30/02 nem ano com 3 dígitos): data inválida trava o salvamento.
      if (y >= 1000 && isValidDateKey(k)) date = k;
    })
    && !take(/\bdia (\d{1,2})\b/, (m) => {
      const d = Number(m[1]); if (d < 1 || d > 31) return;
      // Próximo mês (a partir deste) que tem esse dia: "dia 31" em novembro vai para dezembro.
      for (let i = 0; i < 13; i++) {
        const c = new Date(ty, tm - 1 + i, d);
        if (c.getDate() !== d) continue;
        const k = keyOf(c);
        if (k >= today) { date = k; break; }
      }
    })) {
    for (const [re, wd] of WEEKDAYS) {
      const m = re.exec(f);
      if (!m) continue;
      spans.push({ start: m.index, end: m.index + m[0].length });
      const diff = (wd - parseKey(today).getDay() + 7) % 7 || 7;
      date = addDays(today, diff);
      break;
    }
  }
  if (time && !date) date = today;
  return { date, time, spans };
}

function cleanTitle(line: string, spans: Span[]) {
  let t = line.normalize("NFC");
  for (const s of [...spans].sort((a, b) => b.start - a.start)) t = t.slice(0, s.start) + " " + t.slice(s.end);
  t = t.replace(/^\s*(tarefa|compromisso|evento|ideia|nota|anotacao|anotação|obs)\s*:\s*/i, "");
  let f = fold(t).trim();
  const filler = FILLER.exec(f);
  if (filler) t = t.trim().slice(filler[0].length);
  t = t.replace(/\s+/g, " ").trim();
  // Tira preposições soltas que sobraram no fim ou no começo ("na", "às", "dia"...).
  const loose = /^(na|no|nas|nos|de|da|do|em|as|às|a|à|dia|ate|até|pra|para|e)$/i;
  let words = t.split(" ");
  while (words.length > 1 && loose.test(words[words.length - 1])) words.pop();
  while (words.length > 1 && loose.test(words[0]) && !/^(a|e)$/i.test(words[0])) words.shift();
  t = words.join(" ").replace(/[\s,;.-]+$/, "");
  return t ? t[0].toLocaleUpperCase("pt-BR") + t.slice(1) : t;
}

/** Classifica uma linha do despejo. */
export function classify(line: string, today: string): BrainItem {
  const text = line.normalize("NFC").trim();
  const f = fold(text);
  const { date, time, spans } = findWhen(text, today);
  const title = cleanTitle(text, spans) || text;
  const tf = fold(title);
  let kind: ItemKind;
  if (/^(ideia|nota|anotacao|obs)\s*:/.test(f)) kind = "anotacao";
  else if (/^(compromisso|evento)\s*:/.test(f)) kind = date ? "compromisso" : "tarefa";
  else if (/^tarefa\s*:/.test(f)) kind = "tarefa";
  else if (date && (time || APPOINTMENT.test(f))) kind = "compromisso";
  else if (date || TASK_START.test(tf) || FILLER.test(f)) kind = "tarefa";
  else kind = "anotacao";
  const noteTitle = text.replace(/^\s*(ideia|nota|anotação|anotacao|obs)\s*:\s*/i, "");
  const cap = (v: string) => v ? v[0].toLocaleUpperCase("pt-BR") + v.slice(1) : v;
  return { kind, title: kind === "anotacao" ? cap(noteTitle) : title, text, date, time: kind === "compromisso" ? (time || "09:00") : time };
}

/** Quebra o texto em itens: uma linha, um ponto e vírgula ou um marcador de lista = um item. */
export function splitDump(dump: string, today: string): BrainItem[] {
  return dump.split(/\r?\n|;/).map((l) => l.replace(/^\s*([-*•·]|\d+[.)])\s*/, "").trim()).filter((l) => l.length > 1).map((l) => classify(l, today));
}

const RANK: Record<Priority, number> = { high: 0, medium: 1, low: 2 };

/**
 * Remaneja tarefas atrasadas (não concluídas, com data antes de hoje) para hoje em diante,
 * no máximo `perDay` tarefas por dia contando as que já estão marcadas. Alta prioridade primeiro.
 */
export function planReschedule(tasks: Task[], today: string, perDay = 3): { id: string; from: string; to: string }[] {
  const open = tasks.filter((t) => t.status !== "done" && t.dueDate);
  const overdue = open.filter((t) => t.dueDate < today).sort((a, b) => RANK[a.priority] - RANK[b.priority] || a.dueDate.localeCompare(b.dueDate));
  const load = new Map<string, number>();
  for (const t of open) if (t.dueDate >= today) load.set(t.dueDate, (load.get(t.dueDate) ?? 0) + 1);
  const moves: { id: string; from: string; to: string }[] = [];
  let day = today;
  for (const t of overdue) {
    while ((load.get(day) ?? 0) >= perDay) day = addDays(day, 1);
    load.set(day, (load.get(day) ?? 0) + 1);
    moves.push({ id: t.id, from: t.dueDate, to: day });
  }
  return moves;
}
