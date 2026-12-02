import { OG_SIZE, renderOg } from "@/lib/og";
import { PAGES } from "@/lib/pages";

export const size = OG_SIZE;
export const contentType = "image/png";
export const alt = PAGES.home.title;

export default function Image() {
  return renderOg("Agência de e-commerce para marcas, indústrias e lojas virtuais", "Amazon é o nosso carro-chefe");
}
