import { LOJA } from "@/lib/loja-config";

/** Monograma AZ: a bandana com costura forma o "A". */
export function Logo({ sobreCobalto = false, altura = 48 }: { sobreCobalto?: boolean; altura?: number }) {
  const tinta = sobreCobalto ? "#FFFFFF" : "#10131C";
  const bandana = sobreCobalto ? "#FFD23F" : "#2243D6";
  const costura = sobreCobalto ? "#142C9E" : "#FFFFFF";
  const descritor = sobreCobalto ? "#FFD23F" : "#2243D6";
  return (
    <svg viewBox="0 0 236 70" height={altura} role="img" aria-label={`${LOJA.marca} ${LOJA.descritor}`}>
      <path d="M6 60L30 8L54 60Z" fill={bandana} />
      <path d="M15 52L30 19L45 52" fill="none" stroke={costura} strokeWidth="2" strokeDasharray="4 3" />
      <path d="M58 12H96L62 56H98" fill="none" stroke={tinta} strokeWidth="10" strokeLinejoin="round" />
      <text x="108" y="48" fontFamily="var(--font-archivo), sans-serif" fontStretch="125%" fontWeight="850" fontSize="42" fill={tinta}>
        {LOJA.palavraLogo}
      </text>
      <text x="110" y="64" fontFamily="var(--font-figtree), sans-serif" fontWeight="700" fontSize="11" fill={descritor}>
        {LOJA.descritor}
      </text>
    </svg>
  );
}
