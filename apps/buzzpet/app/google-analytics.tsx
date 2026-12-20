import Script from "next/script";

// Propriedade GA4 própria da BuzzPet (NEXT_PUBLIC_GA_ID). Sem ela, nada é carregado:
// a propriedade da AZ Pet não deve receber as visitas deste domínio.
const GA_ID = process.env.NEXT_PUBLIC_GA_ID;

// Só em produção: `next dev` e previews da Vercel não entram nos relatórios.
const enabled =
  !!GA_ID && process.env.NODE_ENV === "production" && process.env.VERCEL_ENV !== "preview";

export function GoogleAnalytics() {
  if (!enabled) return null;
  return (
    <>
      <Script
        src={`https://www.googletagmanager.com/gtag/js?id=${GA_ID}`}
        strategy="afterInteractive"
      />
      <Script id="ga4-init" strategy="afterInteractive">
        {`
          window.dataLayer = window.dataLayer || [];
          function gtag(){dataLayer.push(arguments);}
          window.gtag = gtag;
          gtag('js', new Date());
          // O token do pedido viaja em ?t=: nas páginas /pedido/ o GA recebe a URL sem query
          // (regra espelhada em safe-page-location.ts).
          gtag('config', '${GA_ID}', {
            page_location: location.pathname.indexOf('/pedido/') === 0 ? location.origin + location.pathname : location.pathname.indexOf('/programada/') === 0 ? location.origin + '/programada/[token]' : location.href
          });

          // O pedido é fechado no WhatsApp: o clique vira "click_whatsapp",
          // para marcar como evento-chave (conversão) no GA4.
          document.addEventListener('click', function (e) {
            var link = e.target instanceof Element ? e.target.closest('a[href]') : null;
            if (!link) return;
            var url = new URL(link.href, location.href);
            if (url.hostname !== 'wa.me' && url.hostname !== 'api.whatsapp.com') return;
            gtag('event', 'click_whatsapp', {
              page_path: location.pathname,
              transport_type: 'beacon'
            });
          });
        `}
      </Script>
    </>
  );
}
