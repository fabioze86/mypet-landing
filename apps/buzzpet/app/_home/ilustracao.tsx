import { useId } from "react";

/** Prefixo único por instância: ids de pattern repetidos no DOM quebram o preenchimento quando o 1º svg está display:none. */
function usePrefixo() {
  return "il" + useId().replace(/[^a-zA-Z0-9]/g, "");
}

function Padroes({ k }: { k: string }) {
  return (
  <defs>
    <pattern id={`${k}-xa`} width="16" height="16" patternUnits="userSpaceOnUse"><rect width="16" height="16" fill="#fff" /><path d="M0 0h8v16H0zM0 0h16v8H0z" fill="#2243d6" fillOpacity=".55" /></pattern>
    <pattern id={`${k}-bo`} width="18" height="18" patternUnits="userSpaceOnUse"><rect width="18" height="18" fill="#ffd23f" /><circle cx="5" cy="5" r="3" fill="#ff5a4e" /><circle cx="14" cy="14" r="3" fill="#ff5a4e" /></pattern>
    <pattern id={`${k}-li`} width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(40)"><rect width="14" height="14" fill="#ff8fa3" /><rect width="6" height="14" fill="#fff" /></pattern>
    <pattern id={`${k}-tq`} width="10" height="10" patternUnits="userSpaceOnUse"><rect width="10" height="10" fill="#19c3c3" /><rect width="10" height="3" fill="#56dada" /></pattern>
    <pattern id={`${k}-ls`} width="10" height="10" patternUnits="userSpaceOnUse"><rect width="10" height="10" fill="#b79cff" /><rect width="10" height="3" fill="#c9b5ff" /></pattern>
    <linearGradient id={`${k}-vidro`} x1="0" x2="1"><stop offset="0" stopColor="#fff" stopOpacity=".55" /><stop offset=".25" stopColor="#fff" stopOpacity=".12" /><stop offset=".8" stopColor="#fff" stopOpacity=".08" /><stop offset="1" stopColor="#fff" stopOpacity=".4" /></linearGradient>
  </defs>
  );
}

function Laco({ k, p, x, y, s = 1, r = 0 }: { k: string; p: string; x: number; y: number; s?: number; r?: number }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${r}) scale(${s})`}>
      <path d="M0 0C-18-29-52-33-52 0S-18 29 0 0Z" fill={`url(#${k}-${p})`} />
      <path d="M0 0C18-29 52-33 52 0S18 29 0 0Z" fill={`url(#${k}-${p})`} />
      <path d="M0 0C18-29 52-33 52 0S18 29 0 0Z" fill="#000" opacity=".1" />
      <rect x="-9" y="-11" width="18" height="22" rx="6" fill={`url(#${k}-${p})`} />
      <rect x="-9" y="-11" width="18" height="22" rx="6" fill="#000" opacity=".22" />
    </g>
  );
}

const DENTRO: [string, number, number, number, number][] = [
  ["tq", -30, -30, 0.5, -20], ["li", 20, -20, 0.5, 25], ["bo", -15, 10, 0.5, 10], ["ls", 25, 30, 0.5, -30],
  ["xa", -28, 55, 0.5, 15], ["tq", 18, 70, 0.5, -10], ["li", -5, -55, 0.45, 35], ["bo", 30, -50, 0.45, -15],
];

/** Pote de vidro cheio de laços, com rótulo da marca. */
export function IlustracaoPote({ className = "" }: { className?: string }) {
  const k = usePrefixo();
  return (
    <svg viewBox="0 0 300 300" className={className} role="img" aria-label="Pote de laços BuzzPet">
      <Padroes k={k} />
      <rect width="300" height="300" rx="22" fill="#ff8fa3" />
      <Laco k={k} p="tq" x={60} y={250} s={0.7} r={-20} />
      <Laco k={k} p="bo" x={240} y={256} s={0.7} r={24} />
      <g transform="translate(150 150) rotate(-6)">
        <ellipse cx="6" cy="92" rx="70" ry="12" fill="#000" opacity=".15" />
        <clipPath id={`${k}-pote`}><rect x="-62" y="-66" width="124" height="158" rx="20" /></clipPath>
        <g clipPath={`url(#${k}-pote)`}>{DENTRO.map(([p, x, y, s, r], i) => <Laco k={k} key={i} p={p} x={x} y={y} s={s} r={r} />)}</g>
        <rect x="-62" y="-66" width="124" height="158" rx="20" fill={`url(#${k}-vidro)`} stroke="#fff" strokeOpacity=".8" strokeWidth="2" />
        <rect x="-56" y="-84" width="112" height="22" rx="6" fill="#fff" opacity=".85" />
        <circle cx="0" cy="36" r="26" fill="#fff" />
        <circle cx="0" cy="36" r="21" fill="none" stroke="#2243d6" strokeWidth="1.4" strokeDasharray="3 2.4" />
        <text x="0" y="43" textAnchor="middle" fontFamily="var(--font-marca), sans-serif" fontWeight="900" fontSize="13" letterSpacing="-0.5" fill="#2243d6">buzz</text>
      </g>
    </svg>
  );
}

/** Laços espalhados, para o fundo do banner fixo (lado direito). */
export function IlustracaoLacos({ className = "" }: { className?: string }) {
  const k = usePrefixo();
  const L: [string, number, number, number, number][] = [
    ["li", 700, 140, 1.6, -10], ["xa", 940, 120, 1.6, 12], ["tq", 1100, 260, 1.5, -6], ["bo", 760, 380, 1.6, 8], ["ls", 1000, 400, 1.5, -14],
  ];
  return (
    <svg viewBox="0 0 1200 520" preserveAspectRatio="xMaxYMid slice" className={className} aria-hidden="true">
      <Padroes k={k} />
      {L.map(([p, x, y, s, r], i) => <Laco k={k} key={i} p={p} x={x} y={y} s={s} r={r} />)}
    </svg>
  );
}
