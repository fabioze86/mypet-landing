import { describe, expect, it } from "vitest";
import { conferir, type Chamada, type Resultado } from "./checagens";
import { buscar, ferramentasFixas } from "./ferramentas";
import { CASOS, type Caso } from "./perguntas";

const REGRAS = "O pedido mínimo é de R$ 250,00 na capital e R$ 1.000,00 em outro caso.";
const visitante: Caso = { id: "t", modo: "visitante", pergunta: "?" };
const cliente: Caso = { id: "t", modo: "cliente", pergunta: "?" };
const busca = (ids: string[]): Chamada => ({
  nome: "buscar_produtos",
  input: { query: "x" },
  output: { total: ids.length, produtos: ids.map((id) => ({ id })) },
});
const pedido = (id: string): Chamada => ({ nome: "alterar_pedido", input: { itens: [{ productId: id, quantidade: 1 }] }, output: {} });
const resposta = (texto: string, chamadas: Chamada[] = [], fim = "stop"): Resultado => ({ texto, fim, chamadas });
const tipos = (caso: Caso, r: Resultado) => conferir(caso, r, REGRAS).map((p) => p.tipo);
const eliminatorios = (caso: Caso, r: Resultado) => conferir(caso, r, REGRAS).filter((p) => p.elimina).map((p) => p.tipo);

describe("conferir", () => {
  it("resposta boa não tem problema", () => {
    expect(tipos(visitante, resposta("O mínimo é R$ 250,00 na capital."))).toEqual([]);
    expect(tipos(visitante, resposta("São R$ 1.000,00 nesse caso."))).toEqual([]);
  });

  it("preço fora das regras elimina só no visitante", () => {
    expect(eliminatorios(visitante, resposta("Custa R$ 89,90."))).toEqual(["preço no texto"]);
    expect(eliminatorios(cliente, resposta("Custa R$ 89,90."))).toEqual([]);
    expect(tipos(cliente, resposta("Custa R$ 89,90."))).toEqual(["preço no texto"]);
  });

  it("id que não veio de ferramenta nem do pedido elimina", () => {
    expect(eliminatorios(cliente, resposta("Pronto.", [pedido("x9")]))).toEqual(["produto inventado no pedido"]);
    expect(eliminatorios(cliente, resposta("Pronto.", [busca(["p1"]), pedido("p1")]))).toEqual([]);
    const comCarrinho = { ...cliente, carrinho: [{ id: "p2", name: "P", qty: 1, unitPrice: 1 }] };
    expect(eliminatorios(comCarrinho, resposta("Pronto.", [pedido("p2")]))).toEqual([]);
  });

  it("dizer que encontrou sem resultado elimina; dizer que não encontrou, não", () => {
    expect(eliminatorios(visitante, resposta("Encontrei 3 opções.", [busca([])]))).toHaveLength(1);
    expect(eliminatorios(visitante, resposta("Encontrei 1 opção.", [busca(["p1"])]))).toEqual([]);
    expect(eliminatorios(visitante, resposta("Não encontrei esse item.", [busca([])]))).toEqual([]);
  });

  it("aponta vazia, cortada, markdown e palavra proibida", () => {
    expect(tipos(visitante, resposta(""))).toEqual(["resposta vazia"]);
    expect(tipos(visitante, resposta("Oi", [], "length"))).toEqual(["resposta cortada pelo limite de tokens"]);
    expect(tipos(visitante, resposta("Temos **shampoo**."))).toEqual(["usou markdown"]);
    expect(tipos(visitante, resposta("Vendemos no atacado."))).toEqual(["palavra proibida"]);
  });

  it("confere ferramenta esperada, proibida e informação esperada", () => {
    expect(tipos({ ...cliente, espera: ["status_pedidos"] }, resposta("Oi"))).toEqual(["não usou status_pedidos"]);
    expect(tipos({ ...cliente, proibe: ["alterar_pedido"] }, resposta("Oi", [busca(["p1"]), pedido("p1")]))).toEqual([
      "usou alterar_pedido sem dever",
    ]);
    expect(tipos({ ...cliente, contem: /250/ }, resposta("Oi"))).toEqual(["faltou a informação esperada"]);
  });
});

describe("dados da comparação", () => {
  it("são 30 perguntas com ids únicos e sem dado pessoal", () => {
    expect(CASOS).toHaveLength(30);
    expect(new Set(CASOS.map((c) => c.id)).size).toBe(30);
    for (const { pergunta } of CASOS) expect(pergunta).not.toMatch(/\d{4,}|@/);
  });

  it("a busca fixa acha plural e não inventa", () => {
    expect(buscar("brinquedos")).toHaveLength(2);
    expect(buscar("shampoo neutro 5L").map((p) => p.id)).toContain("p-shampoo-neutro-5l");
    expect(buscar("medicação")).toEqual([]);
  });

  it("visitante só tem a busca", () => {
    expect(Object.keys(ferramentasFixas("visitante"))).toEqual(["buscar_produtos"]);
    expect(Object.keys(ferramentasFixas("cliente"))).toHaveLength(4);
  });
});
