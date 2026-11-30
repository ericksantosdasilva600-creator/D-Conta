import { describe, expect, it } from "vitest";
import { dayLabel, msUntilNextChange, periodKey } from "../lib/today";

const at = (s: string) => new Date(`${s}:00`); // horário local do aparelho

describe("data do topo", () => {
  it("escreve o dia por extenso", () => {
    expect(dayLabel(at("2026-11-30T12:00"))).toBe("segunda-feira, 30 de novembro");
    expect(dayLabel(at("2026-12-31T23:59"))).toBe("quinta-feira, 31 de dezembro");
    expect(dayLabel(at("2027-01-01T00:01"))).toBe("sexta-feira, 1 de janeiro");
  });
  it("vira o dia à meia-noite local", () => {
    expect(dayLabel(at("2026-11-30T23:59"))).toBe("segunda-feira, 30 de novembro");
    expect(dayLabel(at("2026-12-01T00:00"))).toBe("terça-feira, 1 de dezembro");
  });
});

describe("quando a tela precisa mudar", () => {
  it("muda na virada do dia e na troca da saudação (5h, 12h, 18h)", () => {
    expect(periodKey(at("2026-11-30T23:59"))).not.toBe(periodKey(at("2026-12-01T00:01")));
    expect(periodKey(at("2026-11-30T04:59"))).not.toBe(periodKey(at("2026-11-30T05:00")));
    expect(periodKey(at("2026-11-30T11:59"))).not.toBe(periodKey(at("2026-11-30T12:00")));
    expect(periodKey(at("2026-11-30T17:59"))).not.toBe(periodKey(at("2026-11-30T18:00")));
  });
  it("não muda dentro da mesma saudação", () => {
    expect(periodKey(at("2026-11-30T12:00"))).toBe(periodKey(at("2026-11-30T17:59")));
    expect(periodKey(at("2026-11-30T06:10"))).toBe(periodKey(at("2026-11-30T11:50")));
  });
  it("espera até a próxima mudança, com meio segundo de folga", () => {
    expect(msUntilNextChange(at("2026-11-30T23:59"))).toBe(60_000 + 500);
    expect(msUntilNextChange(at("2026-11-30T04:30"))).toBe(30 * 60_000 + 500);
    expect(msUntilNextChange(at("2026-11-30T05:00"))).toBe(7 * 3_600_000 + 500);
    expect(msUntilNextChange(at("2026-11-30T12:00"))).toBe(6 * 3_600_000 + 500);
    expect(msUntilNextChange(at("2026-11-30T18:00"))).toBe(6 * 3_600_000 + 500);
    expect(msUntilNextChange(at("2026-11-30T00:00"))).toBe(5 * 3_600_000 + 500);
  });
  it("a próxima espera nunca é zero nem passa de um dia", () => {
    for (const h of [0, 3, 5, 9, 12, 15, 18, 22, 23]) {
      const ms = msUntilNextChange(at(`2026-11-30T${String(h).padStart(2, "0")}:15`));
      expect(ms).toBeGreaterThan(0);
      expect(ms).toBeLessThanOrEqual(24 * 3_600_000);
    }
  });
});
