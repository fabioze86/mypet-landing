import type { ToolSet } from "ai";
import type { AgentMode } from "../agent-prompt";
import { buildCatalogTool, type AgentProduct } from "../agent-catalog-tool";
import { buildCustomerTools } from "../agent-customer-tools";

// Mesmas descrições, entradas e resumos das ferramentas de produção, com dados
// fixos: o catálogo real usa o cache do Next, que não existe fora do app, e
// dados fixos deixam a comparação igual para todos os modelos.

const produto = (id: string, name: string, brand: string, unitPrice: number, variantLabel: string | null = null): AgentProduct => ({
  id,
  name,
  sku: id.toUpperCase(),
  brand,
  variantLabel,
  img: "/x.jpg",
  unitPrice,
  priceLabel: `R$ ${unitPrice.toFixed(2).replace(".", ",")}`,
});

export const PRODUTOS: AgentProduct[] = [
  produto("p-shampoo-neutro-5l", "Shampoo Neutro", "Banho Bom", 89.9, "5L"),
  produto("p-shampoo-neutro-500", "Shampoo Neutro", "Banho Bom", 17.4, "500ml"),
  produto("p-shampoo-filhote-500", "Shampoo Filhotes", "Banho Bom", 19.2, "500ml"),
  produto("p-tapete-confort-30", "Tapete Higiênico Confort Pads", "Confort", 46.3, "30 unidades"),
  produto("p-tapete-confort-7", "Tapete Higiênico Confort Pads", "Confort", 14.7, "7 unidades"),
  produto("p-cama-redonda-m", "Cama Caminha Redonda", "Soneca", 72.1, "M"),
  produto("p-cama-redonda-g", "Cama Caminha Redonda", "Soneca", 98.6, "G"),
  produto("p-bola-borracha", "Brinquedo Bola de Borracha", "Pula Pet", 8.3),
  produto("p-corda-no", "Brinquedo Corda com Nó", "Pula Pet", 11.6),
  produto("p-kit-banho", "Kit Banho", "Banho Bom", 54.8),
  produto("p-guia-retratil-azul", "Guia Retrátil", "Passeio", 39.4, "Azul 5m"),
  produto("p-comedouro-preto", "Comedouro Elevado", "Comilão", 33.7, "Preto"),
];

const plano = (texto: string) => texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
// Raiz simples (sem plural) para "brinquedos" achar "Brinquedo".
const raizes = (texto: string) =>
  plano(texto)
    .split(/[^a-z0-9]+/)
    .filter((palavra) => palavra.length > 2)
    .map((palavra) => palavra.replace(/s$/, ""));

export function buscar(query: string): AgentProduct[] {
  const termos = raizes(query);
  if (termos.length === 0) return [];
  return PRODUTOS.filter((p) => {
    const alvo = plano(`${p.name} ${p.brand} ${p.variantLabel ?? ""}`);
    return termos.every((termo) => alvo.includes(termo));
  });
}

export function ferramentasFixas(modo: AgentMode): ToolSet {
  const mostraPreco = modo === "cliente";
  const catalogo = {
    ...buildCatalogTool({ channel: "avaliacao", showPrices: mostraPreco }),
    execute: async ({ query }: { query: string }) => {
      const achados = buscar(query);
      return {
        total: achados.length,
        produtos: achados.slice(0, 8).map((p) => (mostraPreco ? p : { ...p, unitPrice: null, priceLabel: null })),
      };
    },
  };
  if (modo === "visitante") return { buscar_produtos: catalogo } as ToolSet;

  const cliente = buildCustomerTools({ channel: "avaliacao", buyerId: "avaliacao" });
  return {
    buscar_produtos: catalogo,
    alterar_pedido: {
      ...cliente.alterar_pedido,
      execute: async ({ itens }: { itens: { productId: string; quantidade: number }[] }) => {
        const aplicados = [];
        const recusados = [];
        for (const { productId, quantidade } of itens) {
          const p = PRODUTOS.find((item) => item.id === productId);
          if (p) aplicados.push({ id: p.id, name: p.name, sku: p.sku, brand: p.brand, img: p.img, unitPrice: p.unitPrice ?? 0, qty: quantidade });
          else recusados.push({ productId, motivo: "Produto não encontrado na tabela." });
        }
        return { aplicados, recusados };
      },
    },
    sugerir_reposicao: {
      ...cliente.sugerir_reposicao,
      execute: async () => ({
        tipo: "reposicao" as const,
        itens: [{ ...PRODUTOS[0], unitPrice: 89.9, ultimaCompraDias: 41, intervaloMedioDias: 30, qtdUltimaCompra: 6 }],
      }),
    },
    status_pedidos: {
      ...cliente.status_pedidos,
      execute: async () => ({ pedidos: [{ data: "10/12/2026", status: "enviado", itens: 4, unidades: 18 }] }),
    },
  } as unknown as ToolSet;
}
