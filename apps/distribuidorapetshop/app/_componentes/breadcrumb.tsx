import Link from "next/link";
import { breadcrumbJsonLd, jsonLdScript } from "@mypet/core/seo";
import { clientConfig } from "@/client.config";

export function Breadcrumb({ itens }: { itens: { nome: string; href: string }[] }) {
  const todos = [{ nome: "Início", href: "/" }, ...itens];
  const ld = breadcrumbJsonLd(todos.map((i) => ({ name: i.nome, path: i.href })), clientConfig.domain);
  return (
    <nav aria-label="Você está em" className="py-3 text-xs text-texto-suave">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdScript(ld) }} />
      <ol className="flex flex-wrap items-center gap-1">
        {todos.map((i, idx) => (
          <li key={i.href} className="flex items-center gap-1">
            {idx > 0 && <span aria-hidden="true">›</span>}
            {idx === todos.length - 1 ? (
              <span aria-current="page" className="font-semibold text-texto">{i.nome}</span>
            ) : (
              <Link href={i.href} className="hover:text-marca hover:underline">{i.nome}</Link>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}
