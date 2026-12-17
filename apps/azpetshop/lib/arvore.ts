// Árvore de categorias própria da AZ Pet Shop (varejo).
//
// A tabela `categories` do hub_catalogo é compartilhada com mypet, distribuidora
// e madpet; mexer nela muda os outros sites. Aqui cada categoria da loja só
// "puxa" produtos das categorias do hub, com filtro opcional pelo nome
// (ex.: "80X60", "MANDIOCA"). Nada no banco muda.
//
// Ordem dos nós = ordem do menu. Subcategoria sem produto existe (a página
// responde), mas não aparece no menu nem no sitemap.

export type Fonte = {
  /** Slugs de categorias do hub (a categoria exata, sem descer para as filhas). */
  categorias: string[];
  /** Só entra produto cujo nome casa com isso. */
  inclui?: RegExp;
  /** Sai produto cujo nome casa com isso. */
  exclui?: RegExp;
};

export type Faceta = { slug: string; nome: string; inclui: RegExp };

/** Como mostrar o preço por unidade na página do produto. */
export type Unidade = "unidade" | "kg";

export type NoLoja = {
  slug: string;
  nome: string;
  pai?: string;
  fontes: Fonte[];
  /** Filtros rápidos dentro da página (ex.: Areia › mandioca). */
  facetas?: Faceta[];
  /** Meses (1–12) em que o nó aparece no menu. A página fica no ar o ano todo. */
  temporada?: number[];
  unidade?: Unidade;
  /** "oferta": produtos com selo ativo, de qualquer categoria. */
  especial?: "oferta";
  /** Slugs antigos de /categoria/<slug> (árvore do hub) que passam a apontar para cá (301). */
  antigos?: string[];
};

const PASSEIO = [
  "guias-coleiras-e-peitorais-coleiras",
  "guias-coleiras-e-peitorais-peitorais",
  "guias-coleiras-e-peitorais-guias",
  "guias-coleiras-e-peitorais-enforcadores-e-correntes",
  "gatos-coleiras-e-peitorais",
  "caes-acessorios",
];
const CAMAS = ["caes-moda-e-conforto-camas-e-colchonetes", "gatos-moda-e-conforto-camas-e-colchonetes"];
const COMEDOUROS = ["caes-comedouros-e-bebedouros", "gatos-comedouros-e-bebedouros"];
const AREIAS = ["gatos-banheiros-e-areias", "gatos-higiene"];
const LACOS_HUB = ["caes-moda-e-conforto-lacos-e-gravatas"];
const BANDANAS_HUB = ["caes-moda-e-conforto-bandanas"];
const ACESSORIOS_HUB = [...LACOS_HUB, ...BANDANAS_HUB];

export const ARVORE: NoLoja[] = [
  // Laços e bandanas (home de 2026-12-16). Regex conferidas contra os nomes reais do hub.
  { slug: "bandanas", nome: "Bandanas", fontes: [{ categorias: ACESSORIOS_HUB, inclui: /BANDANA/ }], unidade: "unidade" },
  { slug: "lacos", nome: "Laços", fontes: [{ categorias: LACOS_HUB, inclui: /LA[CÇ]O/, exclui: /POTE/ }], unidade: "unidade" },
  { slug: "potes-de-lacos", nome: "Potes de laços", fontes: [{ categorias: LACOS_HUB, inclui: /POTE/ }], unidade: "unidade" },
  {
    slug: "gravatas-e-gargantilhas",
    nome: "Gravatas e gargantilhas",
    fontes: [{ categorias: ACESSORIOS_HUB, inclui: /GRAVATA|GARGANTILHA|CACHECOL/ }],
    unidade: "unidade",
  },
  { slug: "datas", nome: "Datas", fontes: [] },
  {
    slug: "carnaval",
    nome: "Coleção de Carnaval",
    pai: "datas",
    fontes: [{ categorias: ACESSORIOS_HUB, inclui: /CARNAVAL/ }],
    temporada: [12, 1, 2],
    unidade: "unidade",
  },
  { slug: "higiene", nome: "Higiene", fontes: [], antigos: ["caes-higiene"] },
  {
    slug: "tapete-higienico",
    nome: "Tapete higiênico",
    pai: "higiene",
    fontes: [{ categorias: ["caes-higiene-tapete-higienico"], inclui: /TAPETE/ }],
    facetas: [
      { slug: "descartavel", nome: "Descartável", inclui: /^(?!.*LAVAV)/ },
      { slug: "80x60", nome: "80x60", inclui: /80\s*X\s*60/ },
      { slug: "lavavel", nome: "Lavável", inclui: /LAVAV/ },
    ],
    unidade: "unidade",
    antigos: ["caes-higiene-tapete-higienico"],
  },
  {
    slug: "tapete-lavavel",
    nome: "Tapete lavável",
    pai: "higiene",
    fontes: [{ categorias: ["caes-higiene-tapete-higienico"], inclui: /LAVAV/ }],
  },
  {
    slug: "fraldas-e-calcinhas",
    nome: "Fraldas e calcinhas",
    pai: "higiene",
    fontes: [
      { categorias: ["caes-higiene-fraldas-e-calcinhas"] },
      { categorias: ["caes-higiene-acessorios", "caes-higiene-cuidados-e-limpeza"], inclui: /FRALDA|CALCINHA/ },
    ],
    unidade: "unidade",
    antigos: ["caes-higiene-fraldas-e-calcinhas"],
  },
  {
    slug: "educador-e-limpeza",
    nome: "Educador e limpeza",
    pai: "higiene",
    fontes: [
      {
        categorias: [
          "caes-higiene-educadores-sanitarios",
          "caes-higiene-cuidados-e-limpeza",
          "caes-higiene-coleta-de-fezes-saquinhos",
          "caes-higiene-lenco-umedecido",
          "caes-higiene-sanitario-canino",
        ],
      },
      { categorias: ["caes-higiene-tapete-higienico"], inclui: /JORNAL/ },
    ],
    antigos: ["caes-higiene-educadores-sanitarios", "caes-higiene-sanitario-canino"],
  },

  { slug: "gatos", nome: "Gatos", fontes: [] },
  {
    slug: "areia-para-gato",
    nome: "Areia",
    pai: "gatos",
    fontes: [{ categorias: AREIAS, inclui: /AREIA|GRANULADO|SILICA|SÍLICA/ }],
    facetas: [
      { slug: "mandioca", nome: "Mandioca", inclui: /MANDIOCA/ },
      { slug: "silica", nome: "Sílica", inclui: /SILICA|SÍLICA/ },
      { slug: "biodegradavel", nome: "Biodegradável", inclui: /MANDIOCA|MILHO|SOJA|MADEIRA|PINUS|BIODEGRAD|WOODS/ },
    ],
    unidade: "kg",
    antigos: ["gatos-banheiros-e-areias"],
  },
  {
    slug: "caixa-de-areia-e-pa",
    nome: "Caixa de areia e pá",
    pai: "gatos",
    fontes: [
      { categorias: AREIAS, exclui: /AREIA|GRANULADO|SILICA|SÍLICA|TALCO/ },
      { categorias: ["caes-higiene-acessorios"], inclui: /\bPA\b.*GATO|GATO.*\bPA\b/ },
    ],
    antigos: ["gatos-higiene"],
  },
  {
    slug: "arranhadores",
    nome: "Arranhadores",
    pai: "gatos",
    fontes: [{ categorias: ["gatos-arranhadores"] }],
    antigos: ["gatos-arranhadores"],
  },
  {
    slug: "brinquedos-para-gato",
    nome: "Brinquedos",
    pai: "gatos",
    fontes: [{ categorias: ["gatos-brinquedos"] }],
    antigos: ["gatos-brinquedos"],
  },

  { slug: "passeio", nome: "Passeio", fontes: [], antigos: ["guias-coleiras-e-peitorais"] },
  {
    slug: "coleiras",
    nome: "Coleiras",
    pai: "passeio",
    fontes: [{ categorias: PASSEIO, inclui: /COLEIRA|ENFORCADOR/, exclui: /PEITORAL|GUIA/ }],
    antigos: ["guias-coleiras-e-peitorais-coleiras", "guias-coleiras-e-peitorais-enforcadores-e-correntes"],
  },
  {
    slug: "peitorais",
    nome: "Peitorais",
    pai: "passeio",
    fontes: [{ categorias: PASSEIO, inclui: /PEITORAL/ }],
    antigos: ["guias-coleiras-e-peitorais-peitorais"],
  },
  {
    slug: "guias",
    nome: "Guias",
    pai: "passeio",
    fontes: [{ categorias: PASSEIO, inclui: /GUIA/, exclui: /PEITORAL|COLEIRA/ }],
    antigos: ["guias-coleiras-e-peitorais-guias"],
  },
  {
    slug: "cinto-de-seguranca",
    nome: "Cinto de segurança",
    pai: "passeio",
    fontes: [{ categorias: PASSEIO, inclui: /CINTO/ }],
  },
  {
    slug: "kits-coleira-e-guia",
    nome: "Kits coleira e guia",
    pai: "passeio",
    fontes: [{ categorias: PASSEIO, inclui: /(KIT|CONJ|CJ\b|CONJUNTO).*GUIA|GUIA.*(COLEIRA|PEITORAL)/ }],
  },

  { slug: "camas", nome: "Camas", fontes: [], antigos: CAMAS },
  {
    slug: "caminhas",
    nome: "Caminhas",
    pai: "camas",
    fontes: [{ categorias: CAMAS, inclui: /CAMA/, exclui: /GRANDE|\bGG\b/ }],
  },
  {
    slug: "camas-grandes",
    nome: "Camas grandes",
    pai: "camas",
    fontes: [{ categorias: CAMAS, inclui: /CAMA.*(GRANDE|\bGG\b)/ }],
  },
  {
    slug: "colchonetes-e-mantas",
    nome: "Colchonetes e mantas",
    pai: "camas",
    fontes: [{ categorias: CAMAS, inclui: /COLCHONETE|MANTA|COBERTOR/ }],
  },
  {
    slug: "tapete-gelado",
    nome: "Tapete gelado",
    pai: "camas",
    fontes: [{ categorias: CAMAS, inclui: /GELADO/ }],
  },

  {
    slug: "comedouros-e-bebedouros",
    nome: "Comedouros e bebedouros",
    fontes: [{ categorias: COMEDOUROS }],
    antigos: COMEDOUROS,
  },
  {
    slug: "comedouro-lento",
    nome: "Comedouro lento",
    pai: "comedouros-e-bebedouros",
    fontes: [{ categorias: COMEDOUROS, inclui: /LENTO|SLOW|INTERATIV/ }],
  },
  {
    slug: "bebedouros-e-fontes",
    nome: "Bebedouros e fontes",
    pai: "comedouros-e-bebedouros",
    fontes: [{ categorias: COMEDOUROS, inclui: /BEBEDOURO|FONTE/ }],
  },

  {
    slug: "brinquedos-para-cachorro",
    nome: "Brinquedos para cachorro",
    fontes: [{ categorias: ["caes-brinquedos"] }],
    antigos: ["caes-brinquedos"],
  },

  {
    slug: "roupas",
    nome: "Roupas",
    fontes: [
      { categorias: ["caes-moda-e-conforto-roupinhas"] },
      { categorias: ["caes-moda-e-conforto", "gatos-moda-e-conforto"], inclui: /ROUPA|MOLETOM|CAPA|JAQUETA|BLUSA/ },
    ],
    temporada: [3, 4, 5, 6, 7, 8],
    antigos: ["caes-moda-e-conforto-roupinhas"],
  },

  { slug: "ofertas", nome: "Ofertas", fontes: [], especial: "oferta" },
];

/** O mínimo de produto que a árvore precisa para decidir onde ele entra. */
export type ProdutoArvore = {
  name: string;
  category: { slug: string } | null;
  badge?: unknown;
};

const POR_SLUG = new Map(ARVORE.map((n) => [n.slug, n]));

export function noPorSlug(slug: string): NoLoja | undefined {
  return POR_SLUG.get(slug);
}

export function filhos(slug: string): NoLoja[] {
  return ARVORE.filter((n) => n.pai === slug);
}

function nomeNormalizado(nome: string): string {
  return nome.toUpperCase();
}

function casaFonte(fonte: Fonte, p: ProdutoArvore): boolean {
  if (!p.category || !fonte.categorias.includes(p.category.slug)) return false;
  const nome = nomeNormalizado(p.name);
  if (fonte.inclui && !fonte.inclui.test(nome)) return false;
  if (fonte.exclui && fonte.exclui.test(nome)) return false;
  return true;
}

/** O produto pertence ao nó (pelas fontes do próprio nó, sem contar os filhos)? */
function pertenceDireto(no: NoLoja, p: ProdutoArvore): boolean {
  if (no.especial === "oferta") return Boolean(p.badge);
  return no.fontes.some((f) => casaFonte(f, p));
}

/** Produtos do nó: os dele mais os dos filhos (nó-pai mostra tudo abaixo). */
export function produtosDoNo<T extends ProdutoArvore>(no: NoLoja, produtos: T[]): T[] {
  const nos = [no, ...filhos(no.slug)];
  return produtos.filter((p) => nos.some((n) => pertenceDireto(n, p)));
}

export function aplicaFaceta<T extends ProdutoArvore>(no: NoLoja, faceta: string | undefined, produtos: T[]): T[] {
  const f = no.facetas?.find((x) => x.slug === faceta);
  if (!f) return produtos;
  return produtos.filter((p) => f.inclui.test(nomeNormalizado(p.name)));
}

/**
 * Nó mais específico em que o produto entra (para breadcrumb e preço por unidade):
 * prefere subcategoria a categoria e ignora "Ofertas".
 */
export function noDoProduto(p: ProdutoArvore): NoLoja | undefined {
  const candidatos = ARVORE.filter((n) => n.especial !== "oferta" && pertenceDireto(n, p));
  return candidatos.find((n) => n.pai) ?? candidatos[0];
}

/** Início › Categoria › Subcategoria (sem o produto). */
export function caminho(no: NoLoja): NoLoja[] {
  const pai = no.pai ? noPorSlug(no.pai) : undefined;
  return pai ? [pai, no] : [no];
}

export function emTemporada(no: NoLoja, hoje: Date): boolean {
  if (!no.temporada) return true;
  return no.temporada.includes(hoje.getMonth() + 1);
}

/** Quantos produtos cada nó tem (nó-pai conta os filhos). */
export function contarProdutos(produtos: ProdutoArvore[]): Map<string, number> {
  return new Map(ARVORE.map((n) => [n.slug, produtosDoNo(n, produtos).length]));
}

/** Nós que vão para o menu: com produto e dentro da temporada. */
export function nosVisiveis(contagem: Map<string, number>, hoje: Date): NoLoja[] {
  return ARVORE.filter((n) => {
    if ((contagem.get(n.slug) ?? 0) === 0) return false;
    if (!emTemporada(n, hoje)) return false;
    if (n.pai) {
      const pai = noPorSlug(n.pai);
      if (pai && !emTemporada(pai, hoje)) return false;
    }
    return true;
  });
}

/** Subcategorias sem produto (a estrutura existe, mas fica fora do menu). */
export function nosVazios(contagem: Map<string, number>): NoLoja[] {
  return ARVORE.filter((n) => (contagem.get(n.slug) ?? 0) === 0);
}

/** Redirecionamentos 301 das categorias antigas (hub) para as da loja. */
export function redirecionamentosAntigos(): { de: string; para: string }[] {
  const vistos = new Set<string>();
  const out: { de: string; para: string }[] = [];
  for (const n of ARVORE) {
    for (const antigo of n.antigos ?? []) {
      if (antigo === n.slug || vistos.has(antigo) || POR_SLUG.has(antigo)) continue;
      vistos.add(antigo);
      out.push({ de: antigo, para: n.slug });
    }
  }
  return out;
}

// ---------------------------------------------------------------------------
// Preço por unidade (tapete, fralda: por unidade; areia: por kg).
// O tamanho do pacote só existe no nome do produto ("C/30", "100 UNID", "4KG").
// Quando o nome não deixa claro, não mostramos nada.

export function tamanhoDoPacote(nome: string, unidade: Unidade): number | null {
  const n = nomeNormalizado(nome).replace(/\d+\s*X\s*\d+/g, " ");
  if (unidade === "kg") {
    const m = n.match(/(\d+(?:[.,]\d+)?)\s*KG\b/);
    if (!m) return null;
    const kg = Number(m[1].replace(",", "."));
    return kg > 0 ? kg : null;
  }
  const m =
    n.match(/\bC\s*\/\s*(\d+)\b/) ??
    n.match(/\bCOM\s+(\d+)\b/) ??
    n.match(/\b(\d+)\s*(?:UNID(?:ADES)?|UNI|UND|UN|FOLHAS|PCS)\b/);
  if (!m) return null;
  const qtd = Number(m[1]);
  return qtd > 1 ? qtd : null;
}

export function precoPorUnidade(
  nome: string,
  preco: number | null,
  unidade: Unidade,
): { tamanho: number; valor: number; rotulo: string } | null {
  if (preco == null || !(preco > 0)) return null;
  const tamanho = tamanhoDoPacote(nome, unidade);
  if (!tamanho) return null;
  const valor = preco / tamanho;
  const rotulo = unidade === "kg" ? "por kg" : "por unidade";
  return { tamanho, valor, rotulo };
}
