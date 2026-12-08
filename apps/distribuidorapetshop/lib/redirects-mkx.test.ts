import { describe, expect, it } from "vitest";
import { REDIRECIONAMENTOS_MKX, redirecionamentosMkx, validarRedirecionamentos } from "./redirects-mkx";

describe("redirects da MKX", () => {
  it("cada URL antiga vira duas regras 301 (com e sem barra final)", () => {
    expect(redirecionamentosMkx([{ de: "/produtos/tapete-higienico/", para: "/caes-higiene-tapete-higienico" }])).toEqual([
      { source: "/produtos/tapete-higienico", destination: "/caes-higiene-tapete-higienico", statusCode: 301 },
      { source: "/produtos/tapete-higienico/", destination: "/caes-higiene-tapete-higienico", statusCode: 301 },
    ]);
  });

  it("acusa caminho sem barra inicial, duplicado, para si mesmo e em cadeia", () => {
    expect(
      validarRedirecionamentos([
        { de: "produtos/a", para: "/a" },
        { de: "/b", para: "/c" },
        { de: "/b/", para: "/d" },
        { de: "/e", para: "/e" },
        { de: "/f", para: "/b" },
      ]),
    ).toEqual([
      "produtos/a: caminho precisa começar com /",
      "/b/: URL antiga repetida",
      "/e: aponta para si mesma",
      "/f: aponta para /b, que também é redirecionada",
    ]);
  });

  it("a lista real é válida", () => {
    expect(validarRedirecionamentos(REDIRECIONAMENTOS_MKX)).toEqual([]);
  });
});
