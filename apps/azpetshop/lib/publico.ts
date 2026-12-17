// Chave "Sou pet shop / Sou tutor". Só no navegador: o servidor manda as duas variantes
// e o CSS esconde uma (ver globals.css), para a home continuar em cache.

export type Publico = "pet" | "tutor";
export const CHAVE_PUBLICO = "az-publico";

export function lerPublico(v: string | null | undefined): Publico {
  return v === "tutor" ? "tutor" : "pet";
}

/** Roda no <head>, antes da pintura: evita piscar a variante errada. */
export const SCRIPT_PUBLICO = `try{var v=localStorage.getItem(${JSON.stringify(CHAVE_PUBLICO)});document.documentElement.dataset.publico=v==="tutor"?"tutor":"pet"}catch(e){document.documentElement.dataset.publico="pet"}`;
