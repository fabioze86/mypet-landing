import Link from "next/link";
import { breadcrumbJsonLd, jsonLdScript } from "@mypet/core/seo";
import { clientConfig } from "@/client.config";

const { palette: PALETTE } = clientConfig;

export type ItemBreadcrumb = { name: string; path: string };

/** Breadcrumb visível + schema BreadcrumbList. O primeiro item é sempre "Início". */
export function Breadcrumb({ items }: { items: ItemBreadcrumb[] }) {
  const todos = [{ name: "Início", path: "/" }, ...items];
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLdScript(breadcrumbJsonLd(todos, clientConfig.domain)) }}
      />
      <nav aria-label="Breadcrumb" style={{ marginBottom: 16 }}>
        <ol style={{ display: "flex", flexWrap: "wrap", gap: 6, listStyle: "none", margin: 0, padding: 0, fontSize: 13, color: PALETTE.gray600 }}>
          {todos.map((item, i) => (
            <li key={item.path} style={{ display: "flex", alignItems: "center", gap: 6 }}>
              {i > 0 && <span aria-hidden="true">›</span>}
              {i === todos.length - 1 ? (
                <span style={{ color: PALETTE.navy, fontWeight: 700 }} aria-current="page">{item.name}</span>
              ) : (
                <Link href={item.path} style={{ color: PALETTE.gray600, textDecoration: "none" }}>{item.name}</Link>
              )}
            </li>
          ))}
        </ol>
      </nav>
    </>
  );
}
