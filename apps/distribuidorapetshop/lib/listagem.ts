import type { ItemVitrine } from "./vitrine";

export type Ordem = "relevancia" | "menor-preco" | "maior-preco" | "maior-desconto" | "a-z";

export const ORDENS: { id: Ordem; rotulo: string }[] = [
  { id: "relevancia", rotulo: "Relevância" },
  { id: "menor-preco", rotulo: "Menor preço" },
  { id: "maior-preco", rotulo: "Maior preço" },
  { id: "maior-desconto", rotulo: "Maior desconto" },
  { id: "a-z", rotulo: "Nome: A-Z" },
];

export const FAIXAS: { id: string; rotulo: string; min: number; max: number }[] = [
  { id: "ate-50", rotulo: "Até R$ 50", min: 0, max: 50 },
  { id: "50-100", rotulo: "R$ 50 a R$ 100", min: 50, max: 100 },
  { id: "100-300", rotulo: "R$ 100 a R$ 300", min: 100, max: 300 },
  { id: "acima-300", rotulo: "Acima de R$ 300", min: 300, max: Number.POSITIVE_INFINITY },
];

export const POR_PAGINA = 24;

export type Filtros = { marcas: string[]; faixa: string | null; oferta: boolean; estoque: boolean; ordem: Ordem; pagina: number };
export type ParamsBusca = Record<string, string | string[] | undefined>;

const PADRAO: Filtros = { marcas: [], faixa: null, oferta: false, estoque: false, ordem: "relevancia", pagina: 1 };

const lista = (v: string | string[] | undefined): string[] => (v === undefined ? [] : Array.isArray(v) ? v : [v]);
const um = (v: string | string[] | undefined): string | undefined => lista(v)[0];

export function lerFiltros(sp: ParamsBusca): Filtros {
  const faixa = um(sp.faixa);
  const ordem = um(sp.ordem);
  const pagina = Number.parseInt(um(sp.page) ?? "1", 10);
  return {
    marcas: lista(sp.marca).map((m) => m.trim()).filter(Boolean),
    faixa: FAIXAS.some((f) => f.id === faixa) ? (faixa as string) : null,
    oferta: um(sp.oferta) === "1",
    estoque: um(sp.estoque) === "1",
    ordem: ORDENS.some((o) => o.id === ordem) ? (ordem as Ordem) : "relevancia",
    pagina: Number.isFinite(pagina) && pagina >= 1 ? pagina : 1,
  };
}

export function temFiltro(f: Filtros): boolean {
  return f.marcas.length > 0 || f.faixa !== null || f.oferta || f.estoque;
}

// ̀-ͯ: marcas diacríticas combinantes (acentos decompostos pelo NFD).
const normalizar = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

export function buscar(itens: ItemVitrine[], termo: string): ItemVitrine[] {
  const termos = normalizar(termo).split(/\s+/).filter(Boolean);
  if (termos.length === 0) return itens;
  return itens.filter((i) => {
    const texto = normalizar(`${i.nome} ${i.marca ?? ""}`);
    return termos.every((t) => texto.includes(t));
  });
}

const naFaixa = (preco: number, id: string) => {
  const f = FAIXAS.find((x) => x.id === id);
  return f ? preco >= f.min && preco < f.max : true;
};

export function aplicarFiltros(itens: ItemVitrine[], f: Filtros): ItemVitrine[] {
  return itens.filter(
    (i) =>
      (f.marcas.length === 0 || (i.marca !== null && f.marcas.includes(i.marca))) &&
      (f.faixa === null || naFaixa(i.preco, f.faixa)) &&
      (!f.oferta || i.precoDe !== null) &&
      (!f.estoque || i.emEstoque),
  );
}

export function ordenar(itens: ItemVitrine[], ordem: Ordem): ItemVitrine[] {
  const copia = [...itens];
  switch (ordem) {
    case "menor-preco":
      return copia.sort((a, b) => a.preco - b.preco);
    case "maior-preco":
      return copia.sort((a, b) => b.preco - a.preco);
    case "maior-desconto":
      return copia.sort((a, b) => (b.descontoPct ?? 0) - (a.descontoPct ?? 0));
    case "a-z":
      return copia.sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
    case "relevancia":
      // sort é estável: dentro de cada grupo, a ordem de entrada se mantém.
      return copia.sort((a, b) => Number(b.emEstoque) - Number(a.emEstoque) || Number(b.precoDe !== null) - Number(a.precoDe !== null));
  }
}

export function facetas(itens: ItemVitrine[]) {
  const marcas = new Map<string, number>();
  for (const i of itens) if (i.marca) marcas.set(i.marca, (marcas.get(i.marca) ?? 0) + 1);
  return {
    marcas: [...marcas].map(([nome, qtd]) => ({ nome, qtd })).sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR")),
    faixas: FAIXAS.map((f) => ({ id: f.id, rotulo: f.rotulo, qtd: itens.filter((i) => naFaixa(i.preco, f.id)).length })).filter((f) => f.qtd > 0),
    oferta: itens.filter((i) => i.precoDe !== null).length,
    estoque: itens.filter((i) => i.emEstoque).length,
  };
}

export function paginar<T>(itens: T[], pagina: number, porPagina: number = POR_PAGINA) {
  const totalPaginas = Math.max(1, Math.ceil(itens.length / porPagina));
  const atual = Math.min(Math.max(1, pagina), totalPaginas);
  return { itens: itens.slice((atual - 1) * porPagina, atual * porPagina), pagina: atual, totalPaginas, total: itens.length };
}

export function hrefListagem(base: string, f: Filtros, mudar: Partial<Filtros>, extra: Record<string, string> = {}): string {
  const mudouFiltro = Object.keys(mudar).some((k) => k !== "pagina");
  const n: Filtros = { ...f, ...mudar, pagina: mudar.pagina ?? (mudouFiltro ? 1 : f.pagina) };
  const sp = new URLSearchParams(extra);
  for (const m of n.marcas) sp.append("marca", m);
  if (n.faixa) sp.set("faixa", n.faixa);
  if (n.oferta) sp.set("oferta", "1");
  if (n.estoque) sp.set("estoque", "1");
  if (n.ordem !== PADRAO.ordem) sp.set("ordem", n.ordem);
  if (n.pagina > 1) sp.set("page", String(n.pagina));
  const qs = sp.toString();
  return qs ? `${base}?${qs}` : base;
}
