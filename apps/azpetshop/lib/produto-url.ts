// URL da página de produto: /produtos/<slug> (product_channel_links.slug).
// O endereço antigo /produtos/<uuid> continua valendo: o proxy responde 308 para o slug.

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function ehUuid(valor: string): boolean {
  return UUID.test(valor);
}

/** O uuid de um caminho /produtos/<uuid>, ou null para qualquer outro caminho. */
export function uuidDoCaminhoDeProduto(pathname: string): string | null {
  const m = /^\/produtos\/([^/]+)$/.exec(pathname);
  return m && ehUuid(m[1]) ? m[1].toLowerCase() : null;
}

/**
 * Slug do produto no canal, lido direto da API do Supabase (anon: a tabela tem
 * leitura pública). Usado no proxy, antes da página: um 308 de verdade, não o
 * meta refresh que um redirect dentro do streaming viraria. Falha = null (a
 * página por uuid continua respondendo).
 */
export async function buscarSlugDoProduto(
  id: string,
  channel: string,
  env: { url?: string; anonKey?: string } = {
    url: process.env.SUPABASE_URL,
    anonKey: process.env.SUPABASE_ANON_KEY,
  },
  fetcher: typeof fetch = fetch,
): Promise<string | null> {
  if (!env.url || !env.anonKey) return null;
  const qs = new URLSearchParams({
    select: "slug",
    channel: `eq.${channel}`,
    product_id: `eq.${id}`,
    limit: "1",
  });
  try {
    const res = await fetcher(`${env.url}/rest/v1/product_channel_links?${qs}`, {
      headers: { apikey: env.anonKey, Authorization: `Bearer ${env.anonKey}` },
      signal: AbortSignal.timeout(1500),
    });
    if (!res.ok) return null;
    const rows = (await res.json()) as { slug: string | null }[];
    return rows[0]?.slug ?? null;
  } catch {
    return null;
  }
}
