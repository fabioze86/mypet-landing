// Textos de marca da AZ Pet. Tudo o que depende de decisão de negócio (nome, aviso,
// redes, fotos) mora aqui: a decisão muda este arquivo, não os componentes.

export type Foto = { src: string; alt: string };

export const LOJA = {
  marca: "AZ Pet",
  descritor: "laços e bandanas",
  /** Palavra ao lado do monograma AZ no logo. */
  palavraLogo: "pet",
  // Sem "frete grátis": a regra não existe no checkout (teste em loja-config.test.ts).
  avisoTopo: { destaque: "Despacho em até 2 dias úteis", resto: "para todo o Brasil" },
  /** URL completa; vazio = o ícone não aparece. */
  redes: { instagram: "", facebook: "", tiktok: "" },
  hashtag: "#AZPetNoBanho",
  /**
   * Fotos de cães e salões (arquivos em public/home/, WebP 1200 px).
   * Cada galeria da home usa um trecho desta lista; com menos fotos do que precisa, a galeria some.
   */
  galeria: [] as Foto[],
  faixaPote: {
    sobretitulo: "Já conhece o pote de laços?",
    titulo: "Deixa a gente apresentar",
    texto:
      "Um pote de laços sempre à mão no fim de cada banho. Organizado, cheio de estampas da estação e em tamanhos que cabem no seu orçamento, com recompra em uma mensagem.",
    href: "/categoria/lacos",
    botao: "Ver laços",
  },
};
