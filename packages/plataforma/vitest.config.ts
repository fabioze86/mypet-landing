import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["testes/**/*.test.ts"],
    globalSetup: ["testes/postgres.ts"],
    // Um Postgres só para toda a suíte: os arquivos rodam em sequência.
    fileParallelism: false,
    hookTimeout: 60_000,
  },
});
