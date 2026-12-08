/**
 * Texto de SEO e FAQ por categoria (slug do hub). Aparecem no fim da página da categoria,
 * e o FAQ também vira JSON-LD. Vazio na v1: preencher junto com a frente de SEO
 * ("Categorias e SEO da loja MKX"), usando a base de palavras-chave.
 */
export const TEXTOS_CATEGORIAS: Record<string, { texto: string; perguntas: { pergunta: string; resposta: string }[] }> = {};
