import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { SEGMENT_LIST } from "@/lib/segments";
import { SegmentPage } from "./segment-page";

describe("SegmentPage", () => {
  for (const segment of SEGMENT_LIST) {
    it(`${segment.path}: uma H1, tópicos em H2, FAQPage e CTAs para o contato`, () => {
      const { container } = render(<SegmentPage segment={segment} />);
      expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
      expect(screen.getByRole("heading", { level: 1, name: segment.h1 })).toBeInTheDocument();
      const h2 = screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent);
      for (const topic of segment.topics) expect(h2).toContain(topic.title);
      const types = [...container.querySelectorAll('script[type="application/ld+json"]')].map((s) => JSON.parse(s.textContent!)["@type"]);
      expect(types).toEqual(expect.arrayContaining(["Service", "FAQPage", "BreadcrumbList"]));
      const ctas = screen.getAllByRole("link", { name: "Fale com um especialista" });
      expect(ctas.map((a) => a.getAttribute("href"))).toEqual(["/contato", "/contato"]);
    });
  }
});
