import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Monorepo: o lint roda da raiz, então o build de cada app também fica de fora.
    "**/.next/**",
    "**/out/**",
    "**/next-env.d.ts",
  ]),
]);

export default eslintConfig;
