import { describe, expect, it } from "vitest";
import { destinoSeguro } from "./destino";

describe("destinoSeguro", () => {
  it.each(["/lojas/buzzpet", "/convite/abc?x=1"])("aceita %s", (v) => expect(destinoSeguro(v)).toBe(v));
  it.each([undefined, "", "https://mau.com", "//mau.com", "/\\mau.com", "/\t/mau.com", "//", "///", "//?a", ["/a"]])("recusa %j", (v) =>
    expect(destinoSeguro(v)).toBe("/lojas"),
  );
});

describe("destinoSeguro olha o resultado", () => {
  it.each(["/..//mau.com", "/.//mau.com", "/%2e%2e//mau.com", "/a/..//mau.com/x"])("recusa %s", (v) =>
    expect(destinoSeguro(v)).toBe("/lojas"),
  );
});
