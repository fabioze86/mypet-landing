import type { Foto } from "@/lib/loja-config";

const PRECISA = { quatro: 4, mosaico: 3 } as const;

/** Fotos de cães e salões. Com menos fotos do que o formato pede, a seção some. */
export function Galeria({ fotos, formato }: { fotos: Foto[]; formato: "quatro" | "mosaico" }) {
  const n = PRECISA[formato];
  if (fotos.length < n) return null;
  const lista = fotos.slice(0, n);
  const grade =
    formato === "quatro"
      ? "grid grid-cols-2 gap-4 md:grid-cols-4"
      : "grid auto-rows-[clamp(280px,34vw,460px)] grid-cols-2 gap-4 md:grid-cols-[1.7fr_1fr_1fr] [&>*:first-child]:col-span-2 md:[&>*:first-child]:col-span-1";
  return (
    <section className="mx-auto max-w-[1240px] px-4 md:px-6">
      <div className={grade}>
        {lista.map((f) => (
          // eslint-disable-next-line @next/next/no-img-element -- arquivos locais em /public/home
          <img key={f.src} src={f.src} alt={f.alt} loading="lazy" className={`h-full w-full rounded-md object-cover ${formato === "quatro" ? "aspect-[300/380]" : ""}`} />
        ))}
      </div>
    </section>
  );
}
