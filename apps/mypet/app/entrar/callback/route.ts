export function GET() {
  // Location relativo: fora da Vercel, request.url traz o endereço interno do
  // servidor (0.0.0.0:3000), e não o domínio que o lojista abriu.
  return new Response(null, { status: 307, headers: { Location: "/agente" } });
}
