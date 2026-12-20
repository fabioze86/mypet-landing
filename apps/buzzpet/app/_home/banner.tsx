import { getBanners, type Banner as BannerHub } from "@mypet/core/banners";
import type { Channel } from "@mypet/core/channels";
import { clientConfig } from "@/client.config";
import { BannerCarrossel, type Slide } from "./banner-carrossel";

/** Banner fixo enquanto o admin não tiver banners do canal. */
export function slidesFixos(data?: { no: string } | null): Slide[] {
  const slideData: Slide[] = data
    ? [{ chave: "pet-data", titulo: "Coleção da data", texto: "Estampas da próxima data comemorativa para o seu salão.", botao: "Ver datas", href: `/categoria/${data.no}`, fundo: "carvao", publico: "pet" }]
    : [];
  return [
    { chave: "pet-lacos", titulo: "Laço e bandana para fechar cada banho", texto: "Pacotes de 10, 20 e 30 peças, com o preço por peça na vitrine.", botao: "Ver laços", href: "/categoria/lacos", fundo: "areia", publico: "pet" },
    ...slideData,
    ...FIXOS_TUTOR,
  ];
}

const FIXOS_TUTOR: Slide[] = [
  { chave: "tutor-bandana", titulo: "A bandana da foto do seu pet", texto: "De pano: lava e usa de novo.", botao: "Ver bandanas", href: "/categoria/bandanas", fundo: "carvao", publico: "tutor" },
  { chave: "tutor-lacos", titulo: "Laço para o dia a dia", texto: "Elástico ou presilha, em pacotes pequenos.", botao: "Ver laços", href: "/categoria/lacos", fundo: "terracota", publico: "tutor" },
];

async function doAdmin(): Promise<BannerHub[]> {
  try {
    return await getBanners(clientConfig.catalogChannel as Channel, "principal");
  } catch (e) {
    console.error("[home] banners do admin", e);
    return [];
  }
}

export async function Banner({ data = null }: { data?: { no: string } | null }) {
  const hub = await doAdmin();
  const slides: Slide[] = hub.length
    ? hub.map((b) => ({ chave: b.id, titulo: b.title ?? "", texto: "", botao: "Ver", href: b.linkUrl ?? "/", fundo: "carvao", publico: "ambos", imagem: b.imageUrl }))
    : slidesFixos(data);
  return <BannerCarrossel slides={slides} />;
}
