import Link from "next/link";
import { resolveRelated } from "@/lib/related";

// Bloco "Leia também": só mostra o que está publicado.
export function RelatedLinks({ title, paths, cta }: { title: string; paths: string[]; cta: string }) {
  const links = resolveRelated(paths);
  if (links.length === 0) return null;
  return (
    <section className="mt-12">
      <h2 className="text-2xl font-bold text-ink">{title}</h2>
      <ul className="mt-6 grid gap-4 md:grid-cols-2">
        {links.map((link) => (
          <li key={link.path}>
            <Link
              href={link.path}
              data-cta={cta}
              className="block h-full rounded-lg border border-line p-5 transition-colors hover:border-accent"
            >
              <span className="block font-semibold text-ink">{link.title}</span>
              <span className="mt-1 block text-sm text-ink-soft">{link.description}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
