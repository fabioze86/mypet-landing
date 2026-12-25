import type { ReactNode } from "react";

/** Prateleira de produtos ("Combina com"). O card vem da loja. */
export function RelatedShelf<T>({
  title,
  items,
  renderItem,
  getKey,
}: {
  title: string;
  items: T[];
  renderItem: (item: T) => ReactNode;
  getKey: (item: T) => string;
}) {
  if (items.length < 2) return null;
  return (
    <section className="pdp-related" style={{ marginTop: 56 }}>
      <style>{`
        .pdp-related ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 16px;
          grid-auto-flow: column; grid-auto-columns: calc((100% - 48px) / 4); overflow-x: auto; scroll-snap-type: x mandatory; }
        .pdp-related li { scroll-snap-align: start; }
        @media (max-width: 768px) { .pdp-related ul { grid-auto-columns: 46%; } }
      `}</style>
      <h2 style={{ fontFamily: "var(--pdp-font-titulo, inherit)", fontSize: 26, margin: "0 0 16px" }}>{title}</h2>
      <ul>
        {items.map((item) => (
          <li key={getKey(item)}>{renderItem(item)}</li>
        ))}
      </ul>
    </section>
  );
}
