import type { CartItem } from "@mypet/core/cart";

// "Compre de novo" sem conta: o último pedido fica guardado só no navegador do
// cliente (nada vai para o servidor). Guardamos o mínimo para recolocar no
// carrinho; o preço é sempre o atual da loja, nunca o guardado.

export const CHAVE_ULTIMO_PEDIDO = "azpetshop:ultimo-pedido";

export type ItemGuardado = Pick<CartItem, "id" | "name" | "sku" | "brand" | "img" | "qty">;
export type UltimoPedido = { em: string; itens: ItemGuardado[] };

export function paraGuardar(itens: CartItem[], agora: Date = new Date()): UltimoPedido {
  return {
    em: agora.toISOString(),
    itens: itens
      .filter((i) => !i.campaignId && i.qty > 0)
      .map(({ id, name, sku, brand, img, qty }) => ({ id, name, sku, brand, img, qty })),
  };
}

export function lerGuardado(raw: string | null): UltimoPedido | null {
  if (!raw) return null;
  try {
    const v = JSON.parse(raw) as UltimoPedido;
    if (!v || typeof v.em !== "string" || !Array.isArray(v.itens)) return null;
    const itens = v.itens.filter(
      (i) => i && typeof i.id === "string" && typeof i.name === "string" && Number.isInteger(i.qty) && i.qty > 0,
    );
    return itens.length > 0 ? { em: v.em, itens } : null;
  } catch {
    return null;
  }
}

export function guardarUltimoPedido(itens: CartItem[]): void {
  try {
    const pedido = paraGuardar(itens);
    if (pedido.itens.length > 0) localStorage.setItem(CHAVE_ULTIMO_PEDIDO, JSON.stringify(pedido));
  } catch {
    // Navegador sem localStorage (modo privado etc.): o atalho só não aparece.
  }
}

export function lerUltimoPedido(): UltimoPedido | null {
  try {
    return lerGuardado(localStorage.getItem(CHAVE_ULTIMO_PEDIDO));
  } catch {
    return null;
  }
}
