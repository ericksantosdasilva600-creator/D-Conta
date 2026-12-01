import { describe, expect, it } from "vitest";
import { splitBill } from "../lib/split";

// @ts-ignore arquivo estático do site, sem tipos
import "../site-static/calculadoras/calc.js";
const calc = (globalThis as any).DaContaCalc;

describe("dividir a conta no app", () => {
  it("100 com 10% entre 3: soma fecha exata, ninguém paga 1 centavo a mais que o outro além do necessário", () => {
    const r = splitBill({ total: 100, taxa: 10, pessoas: 3 });
    expect(r.total).toBe(110);
    expect(r.soma).toBe(110);
    expect(r.grupos.reduce((s, g) => s + g.qtd, 0)).toBe(3);
  });
  it("itens à parte só para quem consumiu", () => {
    const r = splitBill({ total: 200, taxa: 10, pessoas: 4, extra: 60, quemExtra: 2 });
    expect(r.soma).toBe(220);
    const quem = r.grupos.filter((g) => g.extra), nao = r.grupos.filter((g) => !g.extra);
    expect(quem.reduce((s, g) => s + g.qtd, 0)).toBe(2);
    expect(nao.reduce((s, g) => s + g.qtd, 0)).toBe(2);
    expect(quem[0].valor).toBeGreaterThan(nao[0].valor);
  });
  it("valores estranhos não quebram", () => {
    expect(splitBill({ total: 0, taxa: 10, pessoas: 0 }).soma).toBe(0);
    expect(splitBill({ total: 50, taxa: -5, pessoas: 2, extra: 999 }).soma).toBe(50);
  });
  it("dá o mesmo resultado da calculadora do site", () => {
    for (const o of [{ total: 187.35, taxa: 10, pessoas: 7 }, { total: 340, taxa: 12, pessoas: 5, extra: 90, quemExtra: 3 }, { total: 59.9, taxa: 0, pessoas: 3 }]) {
      const a = splitBill(o), b = calc.dividirConta(o);
      expect({ total: a.total, soma: a.soma, taxa: a.taxa, grupos: a.grupos }).toEqual({ total: b.total, soma: b.soma, taxa: b.taxa, grupos: b.grupos });
    }
  });
});
