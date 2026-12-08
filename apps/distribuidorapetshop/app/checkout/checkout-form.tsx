"use client";

import { useState } from "react";
import { cartTotals } from "@mypet/core/cart";
import { useCart } from "@mypet/core/components/cart-provider";
import { formatBRL } from "@mypet/core/catalog-utils";
import { formatCep, formatCnpj, formatCpf, formatWhatsapp, onlyDigits } from "@mypet/core/br-validation";
import type { ShippingOption } from "@mypet/core/melhor-envio";
import { buildRetailQuoteMessage, buildWhatsAppLink } from "@mypet/core/whatsapp";
import { EMPRESA } from "@/lib/empresa";
import { cotarFrete, iniciarPagamento } from "./actions";

const campo = "flex flex-col gap-1 text-sm font-semibold text-texto";
const entrada = "h-11 rounded-lg border border-borda px-3 text-base font-normal outline-none focus:border-marca";

const formatarDocumento = (v: string) => (onlyDigits(v).length > 11 ? formatCnpj(v) : formatCpf(v)) || v;

export function CheckoutForm() {
  const { cart } = useCart();
  const items = cart.items.map((i) => ({ id: i.id, qty: i.qty }));
  const [cliente, setCliente] = useState({ nome: "", cpf: "", email: "", whatsapp: "" });
  const [endereco, setEndereco] = useState({ cep: "", logradouro: "", numero: "", complemento: "", bairro: "", cidade: "", uf: "" });
  const [subtotal, setSubtotal] = useState<number | null>(null);
  const [opcoes, setOpcoes] = useState<ShippingOption[]>([]);
  const [servico, setServico] = useState<number | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState("");

  const frete = opcoes.find((o) => o.serviceId === servico) ?? null;
  const total = subtotal !== null && frete ? Math.round((subtotal + frete.price) * 100) / 100 : null;
  // O servidor relê os preços; se mudaram desde que o item foi para a cesta, o cliente é avisado antes de pagar.
  const precoMudou = subtotal !== null && Math.abs(subtotal - cartTotals(cart.items).totalValue) >= 0.01;
  // Plano B quando o frete ou o pagamento falham: fechar o mesmo pedido pelo WhatsApp.
  const linkWhatsApp = buildWhatsAppLink(EMPRESA.whatsapp, buildRetailQuoteMessage(cart.items, { nome: cliente.nome, whatsapp: cliente.whatsapp }));

  async function calcularFrete() {
    setErro("");
    setOcupado(true);
    setOpcoes([]);
    setServico(null);
    setSubtotal(null);
    const cep = onlyDigits(endereco.cep);
    try {
      try {
        const via = await fetch(`https://viacep.com.br/ws/${cep}/json/`).then((r) => r.json());
        if (via && !via.erro) {
          setEndereco((a) => ({ ...a, logradouro: a.logradouro || via.logradouro, bairro: a.bairro || via.bairro, cidade: a.cidade || via.localidade, uf: a.uf || via.uf }));
        }
      } catch {
        // Sem ViaCEP o cliente preenche o endereço à mão.
      }
      const r = await cotarFrete({ items, cep });
      if (!r.ok) {
        setErro(r.error);
        return;
      }
      setSubtotal(r.subtotal);
      setOpcoes(r.options);
    } catch {
      setErro("Não foi possível continuar. Tente novamente.");
    } finally {
      setOcupado(false);
    }
  }

  async function pagar(e: React.FormEvent) {
    e.preventDefault();
    setErro("");
    setOcupado(true);
    try {
      const r = await iniciarPagamento({ items, customer: cliente, address: endereco, shippingServiceId: servico });
      if (!r.ok) {
        setOcupado(false);
        setErro(r.error);
        return;
      }
      // Sem setOcupado(false): a página está saindo para o Asaas.
      window.location.assign(r.paymentUrl);
    } catch {
      setOcupado(false);
      setErro("Não foi possível continuar. Tente novamente.");
    }
  }

  if (cart.items.length === 0) return <p className="rounded-lg bg-white p-6">Sua cesta está vazia.</p>;

  return (
    <form onSubmit={pagar} className="grid gap-6">
      <fieldset className="grid gap-3 rounded-lg bg-white p-5">
        <legend className="mb-2 text-lg font-bold text-texto">Seus dados</legend>
        <label className={campo}>Nome completo ou razão social<input className={entrada} value={cliente.nome} onChange={(e) => setCliente({ ...cliente, nome: e.target.value })} autoComplete="name" required /></label>
        <label className={campo}>CPF ou CNPJ<input className={entrada} value={cliente.cpf} onChange={(e) => setCliente({ ...cliente, cpf: formatarDocumento(e.target.value) })} inputMode="numeric" required /></label>
        <label className={campo}>E-mail<input className={entrada} type="email" value={cliente.email} onChange={(e) => setCliente({ ...cliente, email: e.target.value })} autoComplete="email" required /></label>
        <label className={campo}>WhatsApp<input className={entrada} value={cliente.whatsapp} onChange={(e) => setCliente({ ...cliente, whatsapp: formatWhatsapp(e.target.value) })} inputMode="tel" autoComplete="tel" required /></label>
      </fieldset>

      <fieldset className="grid gap-3 rounded-lg bg-white p-5">
        <legend className="mb-2 text-lg font-bold text-texto">Entrega</legend>
        <div className="flex items-end gap-2">
          <label className={`${campo} flex-1`}>CEP<input className={entrada} value={endereco.cep} onChange={(e) => { setEndereco({ ...endereco, cep: formatCep(e.target.value) || e.target.value }); setOpcoes([]); setServico(null); setSubtotal(null); }} inputMode="numeric" autoComplete="postal-code" required /></label>
          <button type="button" onClick={calcularFrete} disabled={ocupado} className="h-11 rounded-full bg-marca px-5 text-sm font-semibold text-white disabled:opacity-50">Calcular frete</button>
        </div>
        <label className={campo}>Rua<input className={entrada} value={endereco.logradouro} onChange={(e) => setEndereco({ ...endereco, logradouro: e.target.value })} required /></label>
        <div className="grid grid-cols-[1fr_2fr] gap-2">
          <label className={campo}>Número<input className={entrada} value={endereco.numero} onChange={(e) => setEndereco({ ...endereco, numero: e.target.value })} required /></label>
          <label className={campo}>Complemento<input className={entrada} value={endereco.complemento} onChange={(e) => setEndereco({ ...endereco, complemento: e.target.value })} /></label>
        </div>
        <label className={campo}>Bairro<input className={entrada} value={endereco.bairro} onChange={(e) => setEndereco({ ...endereco, bairro: e.target.value })} required /></label>
        <div className="grid grid-cols-[3fr_1fr] gap-2">
          <label className={campo}>Cidade<input className={entrada} value={endereco.cidade} onChange={(e) => setEndereco({ ...endereco, cidade: e.target.value })} required /></label>
          <label className={campo}>UF<input className={entrada} value={endereco.uf} maxLength={2} onChange={(e) => setEndereco({ ...endereco, uf: e.target.value.toUpperCase() })} required /></label>
        </div>
        {opcoes.length > 0 && (
          <div role="radiogroup" aria-label="Opções de frete" className="grid gap-2">
            {opcoes.map((o) => (
              <label key={o.serviceId} className={`flex items-center gap-3 rounded-lg border-2 p-3 text-sm ${servico === o.serviceId ? "border-marca" : "border-borda"}`}>
                <input type="radio" name="frete" checked={servico === o.serviceId} onChange={() => setServico(o.serviceId)} />
                <span className="flex-1">{`${o.company} ${o.name}`.trim()}{o.deliveryDays ? ` — até ${o.deliveryDays} dias úteis` : ""}</span>
                <b>{formatBRL(o.price)}</b>
              </label>
            ))}
          </div>
        )}
      </fieldset>

      {subtotal !== null && (
        <div className="grid gap-1 rounded-lg bg-white p-5 text-sm">
          <p className="flex justify-between"><span>Produtos</span><span>{formatBRL(subtotal)}</span></p>
          <p className="flex justify-between"><span>Frete</span><span>{frete ? formatBRL(frete.price) : "—"}</span></p>
          <p className="flex justify-between text-lg font-bold"><span>Total</span><span>{total !== null ? formatBRL(total) : "—"}</span></p>
          <p className="text-xs text-texto-suave">Pix ou cartão em até 3x sem juros (parcela mínima de R$ 40), mesmo valor nas duas formas.</p>
          {precoMudou && <p role="status" className="mt-1 font-semibold text-destaque">Alguns preços mudaram desde que você adicionou os itens à cesta. O valor acima é o atualizado.</p>}
        </div>
      )}

      {erro && (
        <div role="alert" className="grid gap-1">
          <p className="font-semibold text-destaque">{erro}</p>
          <p className="text-sm">
            Tente de novo ou{" "}
            <a href={linkWhatsApp} target="_blank" rel="noopener noreferrer" className="font-semibold text-green-700 underline">feche o pedido pelo WhatsApp</a>.
          </p>
        </div>
      )}

      <button type="submit" disabled={ocupado || !frete} className="h-12 rounded-full bg-destaque font-semibold text-white disabled:opacity-50">
        {ocupado ? "Aguarde…" : "Ir para o pagamento"}
      </button>
      <p className="text-xs text-texto-suave">Você será levado à página segura do Asaas para pagar com Pix ou cartão.</p>
    </form>
  );
}
