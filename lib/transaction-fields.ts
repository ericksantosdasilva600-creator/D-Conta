/** Limpeza dos campos opcionais de um movimento salvo. Valor inválido vira "não existe", sem quebrar o movimento. */

export function normalizePlace(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() ? value.trim().slice(0, 80) : undefined;
}

export function normalizeCreatedAt(value: unknown): string | undefined {
  return typeof value === "string" && value && !Number.isNaN(new Date(value).getTime()) ? value : undefined;
}
