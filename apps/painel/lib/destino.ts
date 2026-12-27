/** Aceita só caminhos internos, para o login não redirecionar a outro site. */
export function destinoSeguro(valor: string | string[] | undefined): string {
  if (typeof valor !== "string" || !valor.startsWith("/") || valor.startsWith("//") || /[\\\s]/.test(valor)) return "/lojas";
  const url = new URL(valor, "http://painel.invalid");
  // Confere o resultado: "/..//mau.com" vira "//mau.com", que o navegador lê como outro site.
  if (url.origin !== "http://painel.invalid" || url.pathname.startsWith("//")) return "/lojas";
  return url.pathname + url.search;
}
