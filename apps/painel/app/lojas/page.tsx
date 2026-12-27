import Link from "next/link";
import { redirect } from "next/navigation";
import { listarLojas } from "@mypet/plataforma/acesso";
import { exigirUsuario } from "@/lib/sessao";
import { Sair } from "../_componentes/sair";

export default async function Lojas({ searchParams }: PageProps<"/lojas">) {
  const usuario = await exigirUsuario();
  const lojas = await listarLojas(usuario.id);
  const { todas } = await searchParams;
  if (lojas.length === 1 && !usuario.acessoGeral && !todas) redirect(`/lojas/${lojas[0].slug}`);
  return (
    <main className="mx-auto max-w-2xl px-4 py-8">
      <div className="mb-6 flex items-center justify-between gap-4">
        <h1 className="text-2xl font-bold">Lojas</h1>
        <Sair />
      </div>
      {lojas.length === 0 && <p className="mb-6 text-sm text-slate-600">Nenhuma loja por aqui ainda.</p>}
      <ul className="mb-6 space-y-3">
        {lojas.map((l) => (
          <li key={l.id}>
            <Link href={`/lojas/${l.slug}`} className="flex items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-4">
              <span className="min-w-0 font-semibold break-words">{l.nome}</span>
              <span className="text-sm text-slate-500">{l.situacao === "suspensa" ? "Suspensa" : l.slug}</span>
            </Link>
          </li>
        ))}
      </ul>
      {usuario.acessoGeral && (
        <Link href="/lojas/nova" className="inline-flex min-h-11 items-center rounded-lg bg-slate-800 px-4 text-sm font-semibold text-white">
          Nova loja
        </Link>
      )}
    </main>
  );
}
