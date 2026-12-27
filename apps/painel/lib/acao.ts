import "server-only";
import { unstable_rethrow } from "next/navigation";
import { ErroDeUso } from "@mypet/plataforma/permissoes";

export type Resultado = { erro?: string; ok?: string; link?: string } | undefined;

/** Mostra ao usuário só erros previstos; o resto vai para o log. */
export async function executar(fn: () => Promise<Resultado>): Promise<Resultado> {
  try {
    return await fn();
  } catch (erro) {
    unstable_rethrow(erro);
    if (erro instanceof ErroDeUso) return { erro: erro.message };
    console.error("[painel] ação falhou:", (erro as Error).message);
    return { erro: "Não foi possível concluir. Tente de novo." };
  }
}

export function texto(dados: FormData, campo: string): string {
  const valor = dados.get(campo);
  return typeof valor === "string" ? valor : "";
}
