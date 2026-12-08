import { describe, expect, it } from "vitest";
import { CLICK_SOUND_KEY, isClickSoundEnabled, setClickSoundEnabled } from "../lib/click-sound";

describe("som ao tocar", () => {
  it("usa chave própria nyvo.* e vem ligado por padrão", () => {
    expect(CLICK_SOUND_KEY).toBe("nyvo.click-sound");
    expect(isClickSoundEnabled()).toBe(true);
  });
  it("desativar não lança erro mesmo sem armazenamento", () => {
    expect(() => setClickSoundEnabled(false)).not.toThrow();
    expect(() => setClickSoundEnabled(true)).not.toThrow();
  });
});
