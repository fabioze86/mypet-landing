import { describe, it, expect } from "vitest";
import {
  ARVORE,
  aplicaFaceta,
  contarProdutos,
  noDoProduto,
  noPorSlug,
  nosVisiveis,
  nosVazios,
  precoPorUnidade,
  produtosDoNo,
  redirecionamentosAntigos,
  tamanhoDoPacote,
} from "./arvore";

const p = (name: string, slug: string, badge?: unknown) => ({ name, category: { slug }, badge });

const PRODUTOS = [
  p("TAPETE HIG BENETTO 100 UNID 55X60", "caes-higiene-tapete-higienico"),
  p("TAPETE HIGIENICO CONFORT PADS C/30 80X60", "caes-higiene-tapete-higienico"),
  p("TAPETE HIGIENICO LAVAVEL ESTAMPADO G", "caes-higiene-tapete-higienico"),
  p("JORNAL HIGIENICO 50 FOLHAS", "caes-higiene-tapete-higienico"),
  p("AREIA MY PET MANDIOCA 4KG FINA", "gatos-banheiros-e-areias"),
  p("AREIA KETS 12 KG", "gatos-banheiros-e-areias"),
  p("GRANULADO MADEIRA IPET WOODS 2KG", "gatos-higiene"),
  p("KIT BANDEJA FOUR PLASTIC LILÁS", "gatos-banheiros-e-areias"),
  p("PA HIGIENICA GATO COM FIGURA", "caes-higiene-acessorios"),
  p("Coleira Neon Rosa", "guias-coleiras-e-peitorais-coleiras"),
  p("Conjunto Guia e Peitoral Neon Rosa", "guias-coleiras-e-peitorais-peitorais"),
  p("Guia Retrátil Basic Napi", "guias-coleiras-e-peitorais-guias"),
  p("ENFORCADOR DE FITA G", "guias-coleiras-e-peitorais-enforcadores-e-correntes"),
  p("JOGO CAMA IGLU NYLON POP", "caes-moda-e-conforto-camas-e-colchonetes"),
  p("TAPETE GELADO LAVIPET GRANDE AZ", "caes-moda-e-conforto-camas-e-colchonetes"),
  p("COBERTOR MANTA FLEECE SOFT", "gatos-moda-e-conforto-camas-e-colchonetes"),
  p("MORDEDOR BOLA TPR M-125", "caes-brinquedos"),
  p("SHAMPOO X", "banho-tosa-shampoos-profissionais-pro"),
];

const nomes = (slug: string) => produtosDoNo(noPorSlug(slug)!, PRODUTOS).map((x) => x.name);

describe("árvore da loja", () => {
  it("slugs únicos e todo pai existe", () => {
    const slugs = ARVORE.map((n) => n.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    for (const n of ARVORE) if (n.pai) expect(noPorSlug(n.pai)).toBeDefined();
  });

  it("menu principal na ordem pedida", () => {
    expect(ARVORE.filter((n) => !n.pai).map((n) => n.slug)).toEqual([
      "higiene", "gatos", "passeio", "camas", "comedouros-e-bebedouros",
      "brinquedos-para-cachorro", "roupas", "ofertas",
    ]);
  });

  it("tapete higiênico separa 80x60 e lavável por faceta; jornal vai para educador", () => {
    const no = noPorSlug("tapete-higienico")!;
    const todos = produtosDoNo(no, PRODUTOS);
    expect(todos.map((x) => x.name)).not.toContain("JORNAL HIGIENICO 50 FOLHAS");
    expect(aplicaFaceta(no, "80x60", todos).map((x) => x.name)).toEqual(["TAPETE HIGIENICO CONFORT PADS C/30 80X60"]);
    expect(aplicaFaceta(no, "lavavel", todos)).toHaveLength(1);
    expect(aplicaFaceta(no, "descartavel", todos)).toHaveLength(2);
    expect(nomes("educador-e-limpeza")).toContain("JORNAL HIGIENICO 50 FOLHAS");
  });

  it("areia e caixa de areia não se misturam", () => {
    expect(nomes("areia-para-gato")).toEqual([
      "AREIA MY PET MANDIOCA 4KG FINA", "AREIA KETS 12 KG", "GRANULADO MADEIRA IPET WOODS 2KG",
    ]);
    expect(nomes("caixa-de-areia-e-pa")).toEqual(["KIT BANDEJA FOUR PLASTIC LILÁS", "PA HIGIENICA GATO COM FIGURA"]);
  });

  it("passeio: coleira, peitoral, guia e kit", () => {
    expect(nomes("coleiras")).toEqual(["Coleira Neon Rosa", "ENFORCADOR DE FITA G"]);
    expect(nomes("peitorais")).toEqual(["Conjunto Guia e Peitoral Neon Rosa"]);
    expect(nomes("guias")).toEqual(["Guia Retrátil Basic Napi"]);
    expect(nomes("kits-coleira-e-guia")).toEqual(["Conjunto Guia e Peitoral Neon Rosa"]);
    expect(nomes("passeio")).toHaveLength(4);
  });

  it("camas: caminha, tapete gelado e manta", () => {
    expect(nomes("caminhas")).toEqual(["JOGO CAMA IGLU NYLON POP"]);
    expect(nomes("tapete-gelado")).toEqual(["TAPETE GELADO LAVIPET GRANDE AZ"]);
    expect(nomes("colchonetes-e-mantas")).toEqual(["COBERTOR MANTA FLEECE SOFT"]);
  });

  it("ofertas = produtos com selo ativo", () => {
    const comSelo = [...PRODUTOS, p("X", "caes-brinquedos", { code: "promo" })];
    expect(produtosDoNo(noPorSlug("ofertas")!, comSelo).map((x) => x.name)).toEqual(["X"]);
  });

  it("noDoProduto prefere a subcategoria", () => {
    expect(noDoProduto(PRODUTOS[0])?.slug).toBe("tapete-higienico");
    expect(noDoProduto(PRODUTOS[17])).toBeUndefined();
  });

  it("roupas só aparece no menu de março a agosto; vazias ficam fora", () => {
    const contagem = contarProdutos([...PRODUTOS, p("ROUPA SOFT", "caes-moda-e-conforto-roupinhas")]);
    const em = (d: string) => nosVisiveis(contagem, new Date(d)).map((n) => n.slug);
    expect(em("2026-06-15T12:00:00")).toContain("roupas");
    expect(em("2026-11-15T12:00:00")).not.toContain("roupas");
    expect(em("2026-11-15T12:00:00")).not.toContain("arranhadores");
    expect(nosVazios(contagem).map((n) => n.slug)).toContain("arranhadores");
  });

  it("redirecionamentos antigos não repetem origem nem colidem com slug da loja", () => {
    const r = redirecionamentosAntigos();
    expect(new Set(r.map((x) => x.de)).size).toBe(r.length);
    expect(r).toContainEqual({ de: "caes-higiene-tapete-higienico", para: "tapete-higienico" });
    expect(r).toContainEqual({ de: "gatos-banheiros-e-areias", para: "areia-para-gato" });
    for (const x of r) expect(noPorSlug(x.de)).toBeUndefined();
  });
});

describe("preço por unidade", () => {
  it("lê o tamanho do pacote no nome, ignorando medidas", () => {
    expect(tamanhoDoPacote("TAPETE HIG BENETTO 100 UNID 55X60", "unidade")).toBe(100);
    expect(tamanhoDoPacote("TAPETE HIGIENICO CONFORT PADS C/30 80X60", "unidade")).toBe(30);
    expect(tamanhoDoPacote("TAPETE HIG. GOOD PAD C/7 - 60X60CM", "unidade")).toBe(7);
    expect(tamanhoDoPacote("TAPETE HIGIENICO LAVAVEL ESTAMPADO G", "unidade")).toBeNull();
    expect(tamanhoDoPacote("AREIA HIG GATISSIMO 12KG(10400)", "kg")).toBe(12);
    expect(tamanhoDoPacote("AREIA KETS 12 KG", "kg")).toBe(12);
    expect(tamanhoDoPacote("AREIA X 2,5KG", "kg")).toBe(2.5);
  });

  it("calcula o valor e não inventa sem preço", () => {
    expect(precoPorUnidade("TAPETE HIG BENETTO 100 UNID 55X60", 139.9, "unidade")).toEqual({
      tamanho: 100, valor: 1.399, rotulo: "por unidade",
    });
    expect(precoPorUnidade("AREIA MY PET MANDIOCA 4KG FINA", null, "kg")).toBeNull();
  });
});
