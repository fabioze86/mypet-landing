import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { requireAdminSession } = vi.hoisted(() => ({
  requireAdminSession: vi.fn(),
}));

vi.mock("@/lib/auth", () => ({ requireAdminSession }));
vi.mock("@/lib/regional-pricing", () => ({ ADMIN_CHANNEL: "mypetbrasil" }));
vi.mock("./precos-client", () => ({
  default: () => <form aria-label="editor de preços regionais" />,
}));

import PrecosPage from "./page";

describe("PrecosPage", () => {
  beforeEach(() => {
    const query = {
      select: vi.fn(),
      eq: vi.fn(),
      order: vi.fn(),
    };
    query.select.mockReturnValue(query);
    query.eq.mockReturnValue(query);
    query.order
      .mockReturnValueOnce(query)
      .mockResolvedValueOnce({ data: null, error: { message: "offline" } });
    requireAdminSession.mockResolvedValue({
      supabase: { from: vi.fn(() => query) },
    });
  });

  it("renders a non-editable error state when regional pricing cannot be read", async () => {
    const html = renderToStaticMarkup(await PrecosPage());

    expect(html).toContain('role="alert"');
    expect(html).toContain("Não foi possível carregar os preços regionais");
    expect(html).not.toContain("editor de preços regionais");
  });
});
