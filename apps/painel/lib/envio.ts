export const FALHA = "Não foi possível concluir. Tente de novo.";

/** saindo: a página vai mudar, então o botão continua travado. */
export type Resposta = { erro?: string; saindo?: boolean };

/** O cliente de login lança exceção quando a rede cai; aqui ela vira mensagem. */
export async function executarEnvio(tarefa: () => Promise<Resposta | void>): Promise<Resposta> {
  try {
    return (await tarefa()) ?? {};
  } catch (erro) {
    console.error("[painel] envio falhou:", (erro as Error).message);
    return { erro: FALHA };
  }
}
