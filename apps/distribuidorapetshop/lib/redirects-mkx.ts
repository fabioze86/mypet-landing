export type RedirecionamentoMkx = { de: string; para: string };

/**
 * URLs antigas da loja MKX que têm tráfego ou links (GSC) → URLs novas. 301 de propósito.
 * Preenchida na Tarefa 18 a partir do GSC (frente "Categorias e SEO da loja MKX").
 * Produto que não está na loja nova aponta para a categoria dele.
 */
export const REDIRECIONAMENTOS_MKX: RedirecionamentoMkx[] = [];

const semBarra = (p: string) => p.replace(/\/+$/, "") || "/";

export function validarRedirecionamentos(lista: RedirecionamentoMkx[]): string[] {
  const erros: string[] = [];
  const antigas = new Set<string>();
  for (const r of lista) {
    if (!r.de.startsWith("/") || !r.para.startsWith("/")) {
      erros.push(`${r.de}: caminho precisa começar com /`);
      continue;
    }
    const de = semBarra(r.de);
    if (antigas.has(de)) erros.push(`${r.de}: URL antiga repetida`);
    else if (de === semBarra(r.para)) erros.push(`${r.de}: aponta para si mesma`);
    antigas.add(de);
  }
  for (const r of lista) {
    if (r.para.startsWith("/") && semBarra(r.para) !== semBarra(r.de) && antigas.has(semBarra(r.para))) {
      erros.push(`${r.de}: aponta para ${r.para}, que também é redirecionada`);
    }
  }
  return erros;
}

export function redirecionamentosMkx(lista: RedirecionamentoMkx[] = REDIRECIONAMENTOS_MKX) {
  return lista.flatMap(({ de, para }) => {
    const origem = semBarra(de);
    return [
      { source: origem, destination: para, statusCode: 301 as const },
      { source: `${origem}/`, destination: para, statusCode: 301 as const },
    ];
  });
}
