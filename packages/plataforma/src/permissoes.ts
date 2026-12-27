export type Papel = "dono" | "operador";
export type PapelEfetivo = "geral" | Papel;
export type Acao =
  | "loja.criar"
  | "loja.suspender"
  | "loja.dominios"
  | "loja.renomear"
  | "loja.usuarios"
  | "usuario.desativar";

const PERMITIDOS: Record<Acao, readonly PapelEfetivo[]> = {
  "loja.criar": ["geral"],
  "loja.suspender": ["geral"],
  "loja.dominios": ["geral"],
  "loja.renomear": ["geral", "dono"],
  "loja.usuarios": ["geral", "dono"],
  "usuario.desativar": ["geral"],
};

/** Erro cuja mensagem pode ser mostrada ao usuário. */
export class ErroDeUso extends Error {}

export function pode(papel: PapelEfetivo, acao: Acao): boolean {
  return PERMITIDOS[acao].includes(papel);
}

export function exigir(papel: PapelEfetivo, acao: Acao): void {
  if (!pode(papel, acao)) throw new ErroDeUso("Você não tem permissão para fazer isso.");
}
