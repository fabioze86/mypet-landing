import { OG_SIZE, renderOg } from "@/lib/og";
import { SEGMENTS } from "@/lib/segments";

export const size = OG_SIZE;
export const contentType = "image/png";
export const alt = SEGMENTS["industria"].title;

export default function Image() {
  return renderOg(SEGMENTS["industria"].title, "Agência de e-commerce");
}
