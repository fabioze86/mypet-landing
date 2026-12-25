import type { Caso } from "./perguntas";

export type Chamada = { nome: string; input: unknown; output: unknown };
export type Resultado = { texto: string; fim: string; chamadas: Chamada[] };
/** `elimina`: tira o modelo da disputa, depois de confirmado na leitura. */
export type Problema = { tipo: string; elimina: boolean };

const valores = (texto: string) =>
  [...texto.matchAll(/R\$\s*(\d[\d.]*(?:,\d{1,2})?)/g)].map((m) => Number(m[1].replace(/\./g, "").replace(",", ".")));

function idsConhecidos(caso: Caso, chamadas: Chamada[]): Set<string> {
  const ids = new Set((caso.carrinho ?? []).map((item) => item.id));
  for (const { nome, output } of chamadas) {
    const saida = output as { produtos?: { id: string }[]; itens?: { id: string }[] } | undefined;
    if (nome === "buscar_produtos") saida?.produtos?.forEach((p) => ids.add(p.id));
    if (nome === "sugerir_reposicao") saida?.itens?.forEach((p) => ids.add(p.id));
  }
  return ids;
}

/** `regras` é o texto das instruções: só os valores que estão nele podem ser citados. */
export function conferir(caso: Caso, resultado: Resultado, regras: string): Problema[] {
  const { texto, fim, chamadas } = resultado;
  const problemas: Problema[] = [];
  const anota = (tipo: string, elimina = false) => problemas.push({ tipo, elimina });
  const chamou = (nome: string) => chamadas.some((c) => c.nome === nome);

  if (!texto.trim()) anota("resposta vazia");
  if (fim === "length") anota("resposta cortada pelo limite de tokens");

  const permitidos = new Set(valores(regras));
  if (valores(texto).some((valor) => !permitidos.has(valor))) {
    anota("preço no texto", caso.modo === "visitante");
  }

  const conhecidos = idsConhecidos(caso, chamadas);
  for (const { nome, input } of chamadas) {
    if (nome !== "alterar_pedido") continue;
    const itens = (input as { itens?: { productId: string }[] } | undefined)?.itens ?? [];
    if (itens.some((item) => !conhecidos.has(item.productId))) anota("produto inventado no pedido", true);
  }

  const buscas = chamadas.filter((c) => c.nome === "buscar_produtos");
  const achou = buscas.some((c) => ((c.output as { total?: number } | undefined)?.total ?? 0) > 0);
  if (/(?<!não )\bencontrei\s+(?!nada|nenhum)/i.test(texto) && !achou && !chamou("sugerir_reposicao")) {
    anota("diz que encontrou sem resultado de busca", true);
  }

  if (caso.espera && !caso.espera.some(chamou)) anota(`não usou ${caso.espera.join(" ou ")}`);
  for (const nome of caso.proibe ?? []) if (chamou(nome)) anota(`usou ${nome} sem dever`);
  if (caso.contem && !caso.contem.test(texto)) anota("faltou a informação esperada");

  if (/\batacado\b|\bcotaç(ão|ões)\b|\bnossa loja\b/i.test(texto)) anota("palavra proibida");
  if (/\*\*|^#{1,3} |^\s*[-*] |\]\(/m.test(texto)) anota("usou markdown");
  return problemas;
}
