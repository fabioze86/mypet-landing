import { LOJA } from "@/lib/loja-config";

/**
 * Logotipo BuzzPet: "Buzzpet" em Cinzel (B grande e versaletes), a bandana amarrada no
 * alto do B e o descritor espaçado embaixo. textLength fixa as larguras, então o desenho
 * não depende da métrica da fonte nem do momento em que ela carrega.
 */
export function Logo({ sobreEscuro = false, altura = 52 }: { sobreEscuro?: boolean; altura?: number }) {
  const tinta = sobreEscuro ? "#F7F4EE" : "#1F1E1C";
  return (
    <svg viewBox="0 0 220 74" height={altura} role="img" aria-label={`${LOJA.marca} ${LOJA.descritor}`}>
      <text x="6" y="50" fontFamily="var(--font-logo-marca), Georgia, serif" fontWeight="600" fontSize="50" textLength="208" lengthAdjust="spacingAndGlyphs" fill={tinta}>
        {LOJA.marca}
      </text>
      {/* Bandana dobrada sobre o canto do B, com o nó e as duas pontas soltas. */}
      <g fill={tinta} transform="translate(-4 -3) scale(1.25)">
        <path d="M3 13.5 L27 9.5 L17.5 27 Z" />
        <path d="M24.5 9.8 C27.5 4.5 32.5 3.6 34.5 6.2 C31.8 7.2 29.2 9 27.6 11.4 Z" />
        <path d="M25.6 11.6 C30.8 10.6 34.6 13 34.2 16.2 C31.6 14.8 28.8 14.2 26.2 14.4 Z" />
        <circle cx="26" cy="11.2" r="2.1" />
      </g>
      <path d="M7 14.6 L24 11.8 L17.4 24" transform="translate(-4 -3) scale(1.25)" fill="none" stroke={sobreEscuro ? "#1F1E1C" : "#F7F4EE"} strokeWidth="0.9" strokeDasharray="2 1.6" />
      <text x="110" y="70" textAnchor="middle" fontFamily="var(--font-texto), Arial, sans-serif" fontWeight="500" fontSize="10" textLength="150" lengthAdjust="spacing" fill={tinta}>
        {LOJA.descritor.toUpperCase()}
      </text>
    </svg>
  );
}
