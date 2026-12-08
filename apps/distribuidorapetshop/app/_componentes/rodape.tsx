import Link from "next/link";
import { formatCnpj, formatWhatsapp } from "@mypet/core/br-validation";
import { linkWhatsApp } from "@/lib/config-loja";
import { EMPRESA, enderecoEmLinha } from "@/lib/empresa";
import { IconeWhatsApp } from "./icones";

const POLITICAS = [
  { href: "/politicas/entrega", nome: "Entrega" },
  { href: "/politicas/pagamento", nome: "Formas de pagamento" },
  { href: "/politicas/troca-e-devolucao", nome: "Troca e devolução" },
  { href: "/politicas/privacidade", nome: "Privacidade" },
];

export function Rodape() {
  return (
    <footer className="mt-12 bg-white">
      <div className="mx-auto max-w-6xl px-4 pt-8">
        <div className="rounded-2xl bg-marca p-6 text-white md:flex md:items-center md:justify-between">
          <div>
            <p className="text-xl font-bold">Está com problemas?</p>
            <p className="mt-1 text-sm text-white/90">Fale com a nossa equipe pelo WhatsApp. Atendimento {EMPRESA.horario.toLowerCase()}.</p>
          </div>
          <a href={linkWhatsApp()} target="_blank" rel="noopener noreferrer" className="mt-4 inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-marca md:mt-0">
            <IconeWhatsApp /> Falar no WhatsApp
          </a>
        </div>
        <div className="grid gap-8 py-8 text-sm md:grid-cols-4">
          <div>
            <p className="mb-3 font-bold text-texto">Institucional</p>
            <p className="text-texto-suave">Mais de 20 anos no mercado pet. Fabricação própria, kits para revenda e produtos de giro para pet shops.</p>
          </div>
          <div>
            <p className="mb-3 font-bold text-texto">Políticas</p>
            <ul className="space-y-2">
              {POLITICAS.map((p) => (
                <li key={p.href}><Link href={p.href} className="text-texto-suave hover:text-marca">{p.nome}</Link></li>
              ))}
            </ul>
          </div>
          <div>
            <p className="mb-3 font-bold text-texto">Atendimento</p>
            <p className="text-texto-suave">{EMPRESA.horario}</p>
            <p className="text-texto-suave">WhatsApp {formatWhatsapp(EMPRESA.whatsapp)}</p>
            <p className="text-texto-suave">{EMPRESA.email}</p>
          </div>
          <div>
            <p className="mb-3 font-bold text-texto">Formas de pagamento</p>
            <ul className="flex flex-wrap gap-2 text-xs font-semibold text-texto">
              {["Pix", "Visa", "Mastercard", "Elo", "Amex", "Hipercard"].map((f) => (
                <li key={f} className="rounded border border-borda px-2 py-1">{f}</li>
              ))}
            </ul>
            <p className="mt-2 text-xs text-texto-suave">Cartão em até 3x sem juros (parcela mínima de R$ 40).</p>
          </div>
        </div>
      </div>
      <div className="bg-destaque py-4 text-center text-xs text-white">
        <p>{EMPRESA.razaoSocial} · CNPJ {formatCnpj(EMPRESA.cnpj)}</p>
        <p>{enderecoEmLinha(EMPRESA.endereco)}</p>
        <p>© 2026 {EMPRESA.nomeFantasia}. Todos os direitos reservados.</p>
      </div>
    </footer>
  );
}
