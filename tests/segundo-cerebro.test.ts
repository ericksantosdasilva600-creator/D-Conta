import { describe, expect, it } from "vitest";
import { classify, findWhen, planReschedule, splitDump } from "../lib/segundo-cerebro";
import type { Task } from "../lib/app-data";

// 30/11/2026 é uma segunda-feira.
const HOJE = "2026-11-30";

describe("findWhen", () => {
  it("entende hoje, amanhã e depois de amanhã", () => {
    expect(findWhen("pagar luz hoje", HOJE).date).toBe("2026-11-30");
    expect(findWhen("pagar luz amanhã", HOJE).date).toBe("2026-12-01");
    expect(findWhen("pagar luz depois de amanhã", HOJE).date).toBe("2026-12-02");
  });
  it("entende dia da semana, sempre para a frente", () => {
    expect(findWhen("reunião na sexta", HOJE).date).toBe("2026-12-04");
    expect(findWhen("academia segunda", HOJE).date).toBe("2026-12-07");
  });
  it("entende dd/mm e joga para o ano seguinte quando já passou", () => {
    expect(findWhen("prova 15/12", HOJE).date).toBe("2026-12-15");
    expect(findWhen("renovar CNH 10/02", HOJE).date).toBe("2027-02-10");
    expect(findWhen("viagem 03/01/2027", HOJE).date).toBe("2027-01-03");
  });
  it("entende 'dia 15' no mês atual ou no próximo", () => {
    expect(findWhen("pagar aluguel dia 5", HOJE).date).toBe("2026-12-05");
    expect(findWhen("pagar fatura dia 30", HOJE).date).toBe("2026-11-30");
  });
  it("entende horários", () => {
    expect(findWhen("dentista às 14h", HOJE)).toMatchObject({ date: HOJE, time: "14:00" });
    expect(findWhen("call 9h30 amanhã", HOJE)).toMatchObject({ date: "2026-12-01", time: "09:30" });
    expect(findWhen("aula 19:15 quarta", HOJE)).toMatchObject({ date: "2026-12-02", time: "19:15" });
  });
  it("nunca devolve data que não existe", () => {
    expect(findWhen("pagar boleto dia 31", HOJE).date).toBe("2026-12-31");
    expect(findWhen("pagar dia 30", "2027-02-01").date).toBe("2027-03-30");
    expect(findWhen("dentista 30/02", HOJE).date).toBe("");
    expect(findWhen("prazo 15/12/202", HOJE).date).toBe("");
  });
  it("'a 3' sem 'h' é quantidade, não horário", () => {
    expect(findWhen("mandar mensagem a 3 clientes", HOJE)).toMatchObject({ date: "", time: "" });
    expect(findWhen("reunião a 15h amanhã", HOJE)).toMatchObject({ date: "2026-12-01", time: "15:00" });
  });
  it("o verbo 'ter' não vira terça-feira", () => {
    expect(findWhen("ter paciência com o projeto", HOJE).date).toBe("");
    expect(findWhen("reunião na ter", HOJE).date).toBe("2026-12-01");
  });
  it("aceita texto com acento decomposto (colado do Mac)", () => {
    expect(classify("preciso pagar a conta de luz amanhã".normalize("NFD"), HOJE).title).toBe("Pagar a conta de luz");
  });
  it("não confunde data com horário", () => {
    expect(findWhen("prova 15/12", HOJE).time).toBe("");
  });
});

describe("classify", () => {
  it("compromisso: tem data e hora ou é um evento com data", () => {
    expect(classify("Dentista quinta às 15h", HOJE)).toMatchObject({ kind: "compromisso", title: "Dentista", date: "2026-12-03", time: "15:00" });
    expect(classify("aniversário da Ana sábado", HOJE)).toMatchObject({ kind: "compromisso", date: "2026-12-05", time: "09:00" });
  });
  it("tarefa: verbo de ação ou data sem horário", () => {
    expect(classify("preciso pagar a conta de luz amanhã", HOJE)).toMatchObject({ kind: "tarefa", title: "Pagar a conta de luz", date: "2026-12-01" });
    expect(classify("comprar ração", HOJE)).toMatchObject({ kind: "tarefa", title: "Comprar ração", date: "" });
  });
  it("anotação: ideia solta", () => {
    expect(classify("ideia: vender bolo de pote no trabalho", HOJE)).toMatchObject({ kind: "anotacao", title: "Vender bolo de pote no trabalho" });
    expect(classify("o livro que a Bia indicou é Hábitos Atômicos", HOJE).kind).toBe("anotacao");
  });
  it("prefixo manda: 'tarefa:' vira tarefa mesmo sem verbo", () => {
    expect(classify("tarefa: currículo novo", HOJE).kind).toBe("tarefa");
  });
});

describe("splitDump", () => {
  it("separa linhas, ponto e vírgula e marcadores", () => {
    const items = splitDump("- comprar pão\n• reunião sexta 10h; ideia: canal no YouTube\n\n1) estudar inglês", HOJE);
    expect(items.map((i) => i.kind)).toEqual(["tarefa", "compromisso", "anotacao", "tarefa"]);
  });
});

describe("planReschedule", () => {
  const t = (id: string, dueDate: string, priority: Task["priority"] = "medium", status: Task["status"] = "next"): Task => ({ id, title: id, description: "", status, priority, dueDate, project: "", linkedBudgetId: "", remindAtDue: false, createdAt: "", updatedAt: "" });
  it("leva as atrasadas para hoje em diante, 3 por dia, alta prioridade primeiro", () => {
    const tasks = [t("a", "2026-11-20"), t("b", "2026-11-25", "high"), t("c", "2026-11-28"), t("d", "2026-11-29"), t("hoje1", HOJE), t("feita", "2026-11-01", "high", "done")];
    const moves = planReschedule(tasks, HOJE);
    expect(moves).toEqual([
      { id: "b", from: "2026-11-25", to: HOJE },
      { id: "a", from: "2026-11-20", to: HOJE },
      { id: "c", from: "2026-11-28", to: "2026-12-01" },
      { id: "d", from: "2026-11-29", to: "2026-12-01" },
    ]);
  });
  it("não mexe em nada quando não há atrasadas", () => {
    expect(planReschedule([t("x", "2026-12-10"), t("y", "")], HOJE)).toEqual([]);
  });
});
