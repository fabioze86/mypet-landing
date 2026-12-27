import Link from "next/link";
import { pode } from "@mypet/plataforma/permissoes";
import { exigirAcesso } from "@/lib/sessao";
import { Sair } from "../../_componentes/sair";

export default async function LayoutDaLoja({ children, params }: LayoutProps<"/lojas/[slug]">) {
  const { slug } = await params;
  const acesso = await exigirAcesso(slug);
  return (
    <>
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center gap-x-6 gap-y-1 px-4 py-2">
          <Link href={`/lojas/${slug}`} className="flex min-h-11 max-w-full items-center font-bold break-all">
            {acesso.loja.nome}
          </Link>
          {/* No celular o menu desce para uma linha própria; o nome e "Sair" ficam em cima. */}
          <nav aria-label="Menu da loja" className="order-last flex basis-full flex-wrap items-center gap-x-4 text-sm sm:order-none sm:basis-0 sm:grow">
            {pode(acesso.papel, "loja.renomear") && (
              <Link href={`/lojas/${slug}/configuracoes`} className="flex min-h-11 items-center">
                Configurações
              </Link>
            )}
            <Link href="/lojas?todas=1" className="flex min-h-11 items-center">
              Trocar de loja
            </Link>
            <Link href="/seguranca" className="flex min-h-11 items-center">
              Segurança
            </Link>
          </nav>
          <div className="ml-auto">
            <Sair />
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-4xl px-4 py-8">{children}</main>
    </>
  );
}
