import { LOJA } from "@/lib/loja-config";

const PATHS = {
  instagram: "M7 2h10a5 5 0 015 5v10a5 5 0 01-5 5H7a5 5 0 01-5-5V7a5 5 0 015-5zm0 2a3 3 0 00-3 3v10a3 3 0 003 3h10a3 3 0 003-3V7a3 3 0 00-3-3zm5 3.5a4.5 4.5 0 110 9 4.5 4.5 0 010-9zm0 2a2.5 2.5 0 100 5 2.5 2.5 0 000-5zM17.5 5.3a1.2 1.2 0 110 2.4 1.2 1.2 0 010-2.4z",
  facebook: "M12 2a10 10 0 00-1.6 19.9v-7H7.9V12h2.5V9.8c0-2.5 1.5-3.9 3.8-3.9 1.1 0 2.2.2 2.2.2v2.5h-1.3c-1.2 0-1.6.8-1.6 1.6V12h2.8l-.4 2.9h-2.4v7A10 10 0 0012 2z",
  tiktok: "M16.6 2c.4 2.4 1.8 3.8 4.2 4v3.1c-1.5.1-2.9-.4-4.2-1.2v6.6c0 4.2-4.3 7-8.1 5.2-3.6-1.7-4-6.9-.6-9 1-.6 2.2-.9 3.4-.8v3.3c-.5-.2-1.1-.2-1.6 0-1.6.5-1.9 2.6-.6 3.6 1.4 1 3.5.1 3.5-1.8V2z",
} as const;
const NOMES = { instagram: "Instagram", facebook: "Facebook", tiktok: "TikTok" } as const;

/** Só as redes com URL em LOJA.redes. */
export function IconesRedes() {
  const redes = (Object.keys(PATHS) as (keyof typeof PATHS)[]).filter((k) => LOJA.redes[k]);
  if (redes.length === 0) return null;
  return (
    <div className="flex gap-1">
      {redes.map((k) => (
        <a key={k} href={LOJA.redes[k]} target="_blank" rel="noopener noreferrer" aria-label={NOMES[k]} className="grid h-11 w-11 place-items-center">
          <svg viewBox="0 0 24 24" className="h-[19px] w-[19px] fill-current" aria-hidden="true"><path d={PATHS[k]} /></svg>
        </a>
      ))}
    </div>
  );
}
