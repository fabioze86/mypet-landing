import { BENEFICIOS } from "@/lib/config-loja";
import { ICONES_BENEFICIO } from "./icones";

export function FaixaBeneficios() {
  return (
    <ul className="mx-auto grid max-w-6xl grid-cols-2 gap-4 px-4 py-5 md:grid-cols-4">
      {BENEFICIOS.map((b) => {
        const Icone = ICONES_BENEFICIO[b.icone];
        return (
          <li key={b.titulo} className="flex items-center gap-3 text-marca">
            <Icone />
            <span className="text-xs leading-tight text-texto">
              <b className="block text-sm">{b.titulo}</b>
              {b.texto}
            </span>
          </li>
        );
      })}
    </ul>
  );
}
