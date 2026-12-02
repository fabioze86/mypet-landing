// Marcadores de pendência: [PREENCHER: ...] (dado ou experiência do Fábio) e
// [CONFERIR: ...] (regra externa que pode ter mudado). Ficam em destaque na
// página para ninguém deixar passar; ver lib/marks.ts.
import { PENDING_MARK } from "@/lib/marks";

export function PendingMark({ children }: { children: React.ReactNode }) {
  return <mark className="rounded bg-yellow-200 px-1 font-semibold text-ink">{children}</mark>;
}

export function MarkedText({ text }: { text: string }) {
  const parts = text.split(PENDING_MARK);
  if (parts.length === 1) return <>{text}</>;
  // split com grupo de captura: os índices ímpares são os marcadores.
  return <>{parts.map((part, i) => (i % 2 === 1 ? <PendingMark key={i}>{part}</PendingMark> : part))}</>;
}
