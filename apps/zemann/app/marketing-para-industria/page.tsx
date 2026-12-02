import { pageMetadata } from "@/lib/seo";
import { SEGMENTS } from "@/lib/segments";
import { SegmentPage } from "../_components/segment-page";

const segment = SEGMENTS["industria"];
export const metadata = pageMetadata(segment);

export default function IndustriaPage() {
  return <SegmentPage segment={segment} />;
}
