import Link from "next/link";
import { getBanners, type Banner, type BannerType } from "@mypet/core/banners";
import type { Channel } from "@mypet/core/channels";
import { clientConfig } from "@/client.config";
import { Carrossel } from "./carrossel";

const CANAL = clientConfig.catalogChannel as Channel;

function ImagemBanner({ banner, className, prioridade = false }: { banner: Banner; className: string; prioridade?: boolean }) {
  // Banners vêm do Storage do admin (host variável): <img> simples, sem otimização do Next.
  // eslint-disable-next-line @next/next/no-img-element
  const img = <img src={banner.imageUrl} alt={banner.title ?? ""} className={`h-full w-full rounded-lg object-cover ${className}`} loading={prioridade ? "eager" : "lazy"} fetchPriority={prioridade ? "high" : "auto"} />;
  return banner.linkUrl ? <Link href={banner.linkUrl} className="block">{img}</Link> : img;
}

/** Banner é opcional: falha do hub nunca derruba a home. */
async function carregar(tipo: BannerType): Promise<Banner[]> {
  try {
    return await getBanners(CANAL, tipo);
  } catch (e) {
    console.error(`[banners] falha ao carregar "${tipo}"`, e);
    return [];
  }
}

export async function BannersVitrine() {
  const banners = await carregar("mini");
  if (banners.length === 0) return null;
  return (
    <div className="mx-auto max-w-6xl px-4 pt-4">
      <Carrossel rotulo="Destaques" pontos={false} itemClassName="w-[70%] sm:w-[31%] lg:w-[calc((100%-48px)/5)]">
        {banners.map((b) => <ImagemBanner key={b.id} banner={b} className="aspect-[4/5]" />)}
      </Carrossel>
    </div>
  );
}

export async function BannerPrincipal() {
  const banners = await carregar("principal");
  if (banners.length === 0) {
    return (
      <div className="mx-auto max-w-6xl px-4 pt-4">
        <div className="flex aspect-[16/6] flex-col items-start justify-center rounded-lg bg-gradient-to-r from-marca to-marca-escuro px-8 text-white md:aspect-[16/5]">
          <p className="text-sm font-semibold uppercase tracking-wide text-white/80">Atacado para pet shops</p>
          <p className="mt-2 max-w-xl text-2xl font-bold md:text-4xl">Produtos para revenda com mais giro para a sua loja</p>
          <Link href="/busca?oferta=1" className="mt-5 rounded-full bg-destaque px-6 py-3 text-sm font-semibold">Ver ofertas</Link>
        </div>
      </div>
    );
  }
  return (
    <div className="mx-auto max-w-6xl px-4 pt-4">
      <Carrossel rotulo="Promoções" itemClassName="w-full" autoplayMs={6000}>
        {banners.map((b, i) => <ImagemBanner key={b.id} banner={b} className="aspect-[16/6] md:aspect-[16/5]" prioridade={i === 0} />)}
      </Carrossel>
    </div>
  );
}

export async function BannerDuplo() {
  const banners = await carregar("duplo");
  if (banners.length === 0) return null;
  return (
    <div className="mx-auto max-w-6xl px-4 py-6">
      <Carrossel rotulo="Campanhas" itemClassName="w-full md:w-[calc(50%-6px)]">
        {banners.map((b) => <ImagemBanner key={b.id} banner={b} className="aspect-[16/6]" />)}
      </Carrossel>
    </div>
  );
}
