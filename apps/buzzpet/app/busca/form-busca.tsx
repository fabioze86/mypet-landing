/** Campo de busca da página /busca: o termo atual vem preenchido. */
export function FormBusca({ q }: { q: string }) {
  return (
    <form action="/busca" role="search" className="mb-6 flex max-w-[640px] gap-2">
      <input
        type="search"
        name="q"
        defaultValue={q}
        aria-label="Buscar produtos"
        placeholder="Buscar laço, bandana, tapete…"
        className="min-h-12 min-w-0 flex-1 rounded-full border-[1.5px] border-borda bg-white px-5 text-base text-carvao"
      />
      <button type="submit" className="min-h-12 min-w-11 rounded-full bg-terracota px-6 font-bold text-white">
        Buscar
      </button>
    </form>
  );
}
