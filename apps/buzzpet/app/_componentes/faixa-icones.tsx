/** Faixa sálvia com laço, bandana e coleira em traço creme (aplicação de marca da identidade). Decorativa. */
const LACO = (
  <g>
    <path d="M16 16 C10 9 3 10 3 16 C3 22 10 23 16 16 Z" />
    <path d="M16 16 C22 9 29 10 29 16 C29 22 22 23 16 16 Z" />
    <circle cx="16" cy="16" r="2.4" />
    <path d="M14.5 18 L11 26 M17.5 18 L21 26" />
  </g>
);
const BANDANA = (
  <g>
    <path d="M3 9 H29 L16 27 Z" />
    <path d="M7 12 H25 L16 24" strokeDasharray="2 2" />
    <path d="M3 9 C1 6 2 4 4 4 M29 9 C31 6 30 4 28 4" />
  </g>
);
const COLEIRA = (
  <g>
    <ellipse cx="16" cy="13" rx="12" ry="6" />
    <ellipse cx="16" cy="13" rx="9" ry="3.6" />
    <path d="M16 19 V21" />
    <circle cx="16" cy="24" r="3" />
  </g>
);
const SEQUENCIA = [LACO, BANDANA, COLEIRA, LACO, COLEIRA, BANDANA, COLEIRA];

export function FaixaIcones() {
  return (
    <div aria-hidden="true" className="overflow-hidden bg-salvia py-3">
      <div className="mx-auto flex max-w-[1240px] justify-between gap-6 px-4 md:px-6">
        {SEQUENCIA.map((icone, i) => (
          <svg key={i} viewBox="0 0 32 32" className="size-9 shrink-0" fill="none" stroke="#F7F4EE" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            {icone}
          </svg>
        ))}
      </div>
    </div>
  );
}
