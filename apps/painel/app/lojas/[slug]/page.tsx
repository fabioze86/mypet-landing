import { dominiosDaLoja } from "@mypet/plataforma/lojas";
import { exigirAcesso } from "@/lib/sessao";

export default async function InicioDaLoja({ params }: PageProps<"/lojas/[slug]">) {
  const { loja } = await exigirAcesso((await params).slug);
  const dominios = await dominiosDaLoja(loja.id);
  return (
    <>
      <h1 className="mb-2 text-2xl font-bold break-words">{loja.nome}</h1>
      {loja.situacao === "suspensa" && <p className="mb-4 text-sm font-semibold text-red-700">Loja suspensa</p>}
      <h2 className="mt-6 mb-2 font-semibold">Domínios</h2>
      <ul className="text-sm break-words text-slate-700">
        {dominios.map((d) => (
          <li key={d.dominio}>
            {d.dominio}
            {d.principal && " (principal)"}
          </li>
        ))}
      </ul>
    </>
  );
}
