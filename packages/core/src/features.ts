export type CommerceMode = "quote" | "cart";

/** Como o carrinho é finalizado: cotação no WhatsApp, pagamento online, ou os dois. */
export type CheckoutMode = "whatsapp" | "online" | "ambos";

export type Features = {
  commerce: CommerceMode;
  /** Ausente = "whatsapp" (comportamento anterior a esta feature). */
  checkout?: CheckoutMode;
  /** Endereço da página de produto. Ausente = "id" (/produtos/<uuid>). */
  productUrl?: ProductUrlMode;
};

export type ProductUrlMode = "id" | "slug";

/**
 * Caminho da página de produto. Com productUrl "slug" e o slug do canal
 * disponível: /produtos/areia-wisecat-fina-2kg; senão /produtos/<uuid>.
 */
export function productPath(
  product: { id: string; slug?: string | null },
  features: Pick<Features, "productUrl">,
): string {
  const slug = features.productUrl === "slug" ? product.slug : null;
  return `/produtos/${slug || product.id}`;
}

/** No modo "cart" o preço aparece direto no card; no "quote" ele passa pelo PriceLockSlot (B2B). */
export function showsListPrice(features: Features): boolean {
  return features.commerce === "cart";
}

export function checkoutOptions(features: Features): { online: boolean; whatsapp: boolean } {
  const mode = features.checkout ?? "whatsapp";
  return { online: mode !== "whatsapp", whatsapp: mode !== "online" };
}

export type FeatureDefinition = {
  id: keyof Features;
  label: string;
  description: string;
  options: { value: string; label: string }[];
};

export const FEATURE_REGISTRY: FeatureDefinition[] = [
  {
    id: "commerce",
    label: "Modelo comercial",
    description:
      "Como o site apresenta preço e converte o visitante em contato/venda.",
    options: [
      { value: "quote", label: "Cotação (preço fechado + WhatsApp)" },
      { value: "cart", label: "Preço + carrinho (loja de consumidor)" },
    ],
  },
  {
    id: "checkout",
    label: "Finalização do pedido",
    description: "Como o cliente fecha o carrinho: cotação no WhatsApp, pagamento online, ou os dois.",
    options: [
      { value: "whatsapp", label: "WhatsApp (cotação)" },
      { value: "online", label: "Pagamento online (Asaas)" },
      { value: "ambos", label: "Os dois" },
    ],
  },
  {
    id: "productUrl",
    label: "Endereço do produto",
    description: "Formato da URL da página de produto. O endereço antigo por código redireciona para o nome.",
    options: [
      { value: "id", label: "Código (/produtos/<uuid>)" },
      { value: "slug", label: "Nome (/produtos/areia-wisecat-fina-2kg)" },
    ],
  },
];

export type SiteId = "mypet" | "distribuidora" | "madpet" | "azpetshop" | "buzzpet" | "distribuidoraInstagram" | "distribuidoraPetshop";

export const SITES: Record<SiteId, { name: string; features: Features }> = {
  mypet: {
    name: "My Pet Brasil",
    features: { commerce: "quote", checkout: "whatsapp", productUrl: "id" },
  },
  distribuidora: {
    name: "Distribuidora Petshop",
    features: { commerce: "quote", checkout: "whatsapp", productUrl: "id" },
  },
  madpet: {
    name: "MAD PET",
    features: { commerce: "quote", checkout: "whatsapp", productUrl: "id" },
  },
  azpetshop: {
    name: "AZ Pet Shop",
    // "whatsapp" até as credenciais de produção do Asaas e do Melhor Envio; depois volta a "ambos".
    features: { commerce: "cart", checkout: "whatsapp", productUrl: "slug" },
  },
  buzzpet: {
    name: "BuzzPet",
    // Laços e bandanas (separada da AZ Pet em 2026-12-20). Pedido pelo WhatsApp por enquanto.
    features: { commerce: "cart", checkout: "whatsapp", productUrl: "slug" },
  },
  distribuidoraInstagram: {
    name: "Distribuidora Pet Shop",
    features: { commerce: "cart", checkout: "whatsapp", productUrl: "id" },
  },
  distribuidoraPetshop: {
    name: "Distribuidora Pet Shop",
    // "whatsapp" até as credenciais de produção do Asaas e do Melhor Envio; depois "ambos".
    features: { commerce: "cart", checkout: "whatsapp", productUrl: "slug" },
  },
};
