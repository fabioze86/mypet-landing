import Link from "next/link";

export default function NaoEncontrado() {
  return (
    <main className="mx-auto max-w-xl px-4 py-16 text-center">
      <h1 className="text-2xl font-bold text-marca">Página não encontrada</h1>
      <p className="mt-2 text-texto-suave">O endereço mudou ou o produto saiu do catálogo. Use a busca no topo ou veja as ofertas.</p>
      <Link href="/busca?oferta=1" className="mt-6 inline-block rounded-full bg-destaque px-6 py-3 font-semibold text-white">Ver ofertas</Link>
    </main>
  );
}
