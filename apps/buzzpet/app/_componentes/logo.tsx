import { LOJA } from "@/lib/loja-config";

/** Logo provisório da BuzzPet: a bandana com costura e o nome em texto, até o logo definitivo. */
export function Logo({ sobreCobalto = false, altura = 48 }: { sobreCobalto?: boolean; altura?: number }) {
  const tinta = sobreCobalto ? "#FFFFFF" : "#10131C";
  const bandana = sobreCobalto ? "#FFD23F" : "#2243D6";
  const costura = sobreCobalto ? "#142C9E" : "#FFFFFF";
  const destaque = sobreCobalto ? "#FFD23F" : "#2243D6";
  const [parte1, parte2] = LOJA.logoTexto;
  return (
    <svg viewBox="0 0 232 70" height={altura} role="img" aria-label={`${LOJA.marca} ${LOJA.descritor}`}>
      <path d="M6 60L30 8L54 60Z" fill={bandana} />
      <path d="M15 52L30 19L45 52" fill="none" stroke={costura} strokeWidth="2" strokeDasharray="4 3" />
      <text x="64" y="44" fontFamily="var(--font-marca), sans-serif" fontWeight="900" fontSize="44" letterSpacing="-1.5" fill={tinta}>
        {parte1}
        <tspan fill={destaque}>{parte2}</tspan>
      </text>
      <text x="66" y="64" fontFamily="var(--font-marca), sans-serif" fontWeight="700" fontSize="12.5" fill={destaque}>
        {LOJA.descritor}
      </text>
    </svg>
  );
}
