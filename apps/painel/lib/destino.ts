/** Aceita só caminhos internos, para o login não redirecionar a outro site. */
export function destinoSeguro(valor: string | string[] | undefined): string {
  if (typeof valor !== "string" || !valor.startsWith("/") || /[\\\s]/.test(valor)) return "/lojas";
  const url = new URL(valor, "http://painel.invalid");
  return url.origin === "http://painel.invalid" ? url.pathname + url.search : "/lojas";
}
