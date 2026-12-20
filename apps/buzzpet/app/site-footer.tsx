import Link from "next/link";
import { formatCnpj, formatWhatsapp } from "@mypet/core/br-validation";
import { checkoutOptions } from "@mypet/core/features";
import { clientConfig } from "@/client.config";
import { EMPRESA, enderecoEmLinha } from "@/lib/empresa";
import { LOJA } from "@/lib/loja-config";
import { POLITICAS } from "@/lib/politicas";
import { FaixaIcones } from "./_componentes/faixa-icones";
import { IconesRedes } from "./_componentes/icones-redes";

// Ano fixo: `new Date()` no render estático quebra o build do Next 16. Atualizar ao virar o ano.
const ANO_COPYRIGHT = 2026;
const COMPRAR = [
  ["Bandanas", "/categoria/bandanas"], ["Laços", "/categoria/lacos"], ["Gravatas e gargantilhas", "/categoria/gravatas-e-gargantilhas"],
  ["Tapete higiênico", "/categoria/tapete-higienico"], ["Areia para gato", "/categoria/areia-para-gato"], ["Camas", "/categoria/camas"],
] as const;

export function SiteFooter() {
  const online = checkoutOptions(clientConfig.features).online;
  const h3 = "mb-2.5 font-display text-lg text-carvao";
  const a = "inline-flex min-h-11 items-center text-[15px] text-carvao hover:underline";
  return (
    <footer className="mt-16 bg-areia">
      <FaixaIcones />
      <div className="mx-auto max-w-[1240px] px-4 md:px-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#D9CFC0] py-8">
          <p className="font-display text-xl text-carvao">Não achou o produto ou quer preço para revenda?</p>
          <Link href="/cotacao" className="inline-flex min-h-11 items-center rounded-full bg-terracota px-6 font-bold text-white">Chamar no WhatsApp</Link>
        </div>
        <div className="grid gap-8 py-11 md:grid-cols-[2fr_1fr_1fr]">
          <div>
            <h3 className={h3}>{LOJA.descritor}</h3>
            <p className="mb-3 text-sm text-carvao">{LOJA.linhaProdutos}</p>
            <p className="text-sm leading-relaxed text-cinza">
              {EMPRESA.razaoSocial}
              <br />
              CNPJ {formatCnpj(EMPRESA.cnpj)}
              <br />
              {enderecoEmLinha(EMPRESA.endereco)}
            </p>
            <p className="mt-3 text-sm leading-relaxed text-cinza">
              <a href={`mailto:${EMPRESA.email}`} className="inline-flex min-h-11 items-center text-carvao hover:underline">{EMPRESA.email}</a>
              <br />
              <a
                href={`https://wa.me/${EMPRESA.whatsapp}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-11 items-center text-carvao hover:underline"
              >
                WhatsApp {formatWhatsapp(EMPRESA.whatsapp)}
              </a>
              <br />
              {EMPRESA.horario}
            </p>
            <div className="mt-3 text-carvao"><IconesRedes /></div>
          </div>
          <nav aria-label="Comprar">
            <h3 className={h3}>Comprar</h3>
            <ul>{COMPRAR.map(([nome, href]) => <li key={href}><Link href={href} className={a}>{nome}</Link></li>)}</ul>
          </nav>
          <nav aria-label="Atalhos">
            <h3 className={h3}>Atalhos</h3>
            <ul>
              <li><Link href="/busca" className={a}>Buscar</Link></li>
              {POLITICAS.map((p) => <li key={p.slug}><Link href={`/politicas/${p.slug}`} className={a}>{p.titulo}</Link></li>)}
            </ul>
          </nav>
        </div>
      </div>
      <div className="border-t border-[#D9CFC0]">
        <div className="mx-auto flex max-w-[1240px] flex-wrap items-center justify-between gap-4 px-4 py-4 text-sm text-cinza md:px-6">
          <span>© {ANO_COPYRIGHT} {EMPRESA.nomeFantasia}. Todos os direitos reservados.</span>
          <span>
            {online
              ? `Pix e cartão de crédito em até ${clientConfig.retail?.installments.max ?? 1}x sem juros, em ambiente seguro.`
              : "Formas de pagamento combinadas pelo WhatsApp ao fechar o pedido."}
          </span>
        </div>
      </div>
    </footer>
  );
}
