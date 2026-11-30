import type { NoLoja } from "./arvore";

export type TextoCategoria = {
  /** <title>, até 60 caracteres (sem o nome da loja, que já entra no texto). */
  titulo: string;
  /** Meta descrição, até 155 caracteres. */
  descricao: string;
  /** 2–3 frases no topo da página. */
  intro?: string;
};

// Textos SEO por categoria (Etapa 3). Categoria sem texto aqui usa o padrão abaixo.
export const TEXTOS: Record<string, TextoCategoria> = {};

export function textoCategoria(no: NoLoja): TextoCategoria {
  return (
    TEXTOS[no.slug] ?? {
      titulo: `${no.nome} | AZ Pet Shop`,
      descricao: `${no.nome} para cães e gatos na AZ Pet Shop. Veja preços, escolha e receba em casa.`,
    }
  );
}
