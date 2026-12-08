import Link from "next/link";
import type { NoLoja } from "@/lib/categorias";
import { urlCategoria } from "@/lib/seo-loja";

/** Barra de departamentos com mega menu por CSS (hover e foco de teclado), sem JS. */
export function MenuDepartamentos({ arvore }: { arvore: NoLoja[] }) {
  return (
    <nav aria-label="Departamentos" className="hidden border-t border-borda bg-white md:block">
      <ul className="mx-auto flex max-w-6xl items-center gap-8 px-4">
        <li>
          <Link href="/busca?oferta=1" className="block py-2.5 text-sm font-semibold text-destaque">Ofertas</Link>
        </li>
        {arvore.map((dep, idx) => (
          <li key={dep.id} className="group relative">
            <Link href={urlCategoria(dep.slug)} className="block py-2.5 text-sm text-texto group-hover:text-marca">
              {dep.nome}
            </Link>
            {dep.filhos.length > 0 && (
              <div
                className={`invisible absolute top-full z-50 w-[min(90vw,720px)] rounded-b-lg border-t-2 border-marca bg-white p-5 opacity-0 shadow-lg transition group-focus-within:visible group-focus-within:opacity-100 group-hover:visible group-hover:opacity-100 ${idx > arvore.length / 2 ? "right-0" : "left-0"}`}
              >
                <div className="grid grid-cols-3 gap-6">
                  {dep.filhos.map((sub) => (
                    <div key={sub.id}>
                      <Link href={urlCategoria(sub.slug)} className="text-sm font-bold text-marca hover:underline">{sub.nome}</Link>
                      {sub.filhos.length > 0 && (
                        <ul className="mt-2 space-y-1">
                          {sub.filhos.map((f) => (
                            <li key={f.id}>
                              <Link href={urlCategoria(f.slug)} className="text-sm text-texto-suave hover:text-marca">{f.nome}</Link>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  ))}
                </div>
                <Link href={urlCategoria(dep.slug)} className="mt-4 inline-block text-sm font-semibold text-destaque hover:underline">
                  + Ver todos os produtos de {dep.nome}
                </Link>
              </div>
            )}
          </li>
        ))}
      </ul>
    </nav>
  );
}
