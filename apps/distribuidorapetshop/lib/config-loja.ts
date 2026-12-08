import { buildWhatsAppLink } from "@mypet/core/whatsapp";
import { EMPRESA } from "./empresa";

/** Faixa vermelha no topo de todas as páginas. */
export const FAIXA_TOPO = { texto: "Economize agora! Confira nossas ofertas", href: "/busca?oferta=1" };

export const BENEFICIOS = [
  { icone: "cartao", titulo: "Até 3x sem juros", texto: "no cartão de crédito" },
  { icone: "caminhao", titulo: "Entrega para todo o Brasil", texto: "frete calculado pelo CEP" },
  { icone: "atendimento", titulo: "Atendimento profissional", texto: "seg. a sex., das 8h às 17h" },
  { icone: "cadeado", titulo: "Loja 100% segura", texto: "pagamento processado pelo Asaas" },
] as const;

export type PrateleiraConfig = {
  sobretitulo: string;
  titulo: string;
  filtro: { emOferta: true } | { categoria: string };
  limite: number;
};

/** Prateleiras da home, na ordem. Prateleira sem produto não aparece. Slugs = categories.slug do hub. */
export const PRATELEIRAS: PrateleiraConfig[] = [
  { sobretitulo: "Aproveite as", titulo: "Melhores ofertas", filtro: { emOferta: true }, limite: 12 },
  { sobretitulo: "Mais giro na sua loja", titulo: "Peitorais", filtro: { categoria: "guias-coleiras-e-peitorais-peitorais" }, limite: 12 },
  { sobretitulo: "Moda pet", titulo: "Roupinhas", filtro: { categoria: "caes-moda-e-conforto-roupinhas" }, limite: 12 },
  { sobretitulo: "Reposição", titulo: "Coleiras", filtro: { categoria: "guias-coleiras-e-peitorais-coleiras" }, limite: 12 },
  { sobretitulo: "Conforto", titulo: "Camas e colchonetes", filtro: { categoria: "caes-moda-e-conforto-camas-e-colchonetes" }, limite: 12 },
];

export function linkWhatsApp(mensagem = "Olá! Vim pelo site da Distribuidora Pet Shop."): string {
  return buildWhatsAppLink(EMPRESA.whatsapp, mensagem);
}
