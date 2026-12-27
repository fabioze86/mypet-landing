import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";

const appRoot = fileURLToPath(new URL(".", import.meta.url)).replace(/[/\\]$/, "");

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: { "@": appRoot },
  },
  test: {
    environment: "jsdom",
    setupFiles: ["./vitest.setup.ts"],
    include: ["app/**/*.test.{ts,tsx}", "lib/**/*.test.{ts,tsx}", "scripts/**/*.test.ts"],
    // O primeiro render com jsdom passa de 5 s quando a suíte toda roda em paralelo nesta máquina.
    testTimeout: 20000,
  },
});
