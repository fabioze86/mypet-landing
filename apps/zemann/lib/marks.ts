// Marcadores de pendência deixados no texto para o Fábio completar.
export const PENDING_MARK = /(\[(?:PREENCHER|CONFERIR):[^\]]*\])/g;

export function findPendingMarks(text: string): string[] {
  return text.match(PENDING_MARK) ?? [];
}
