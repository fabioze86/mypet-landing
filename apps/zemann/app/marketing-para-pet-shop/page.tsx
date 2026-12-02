import { pageMetadata } from "@/lib/seo";
import { SEGMENTS } from "@/lib/segments";
import { SegmentPage } from "../_components/segment-page";

const segment = SEGMENTS["pet-shop"];
export const metadata = pageMetadata(segment);

export default function PetShopPage() {
  return <SegmentPage segment={segment} />;
}
