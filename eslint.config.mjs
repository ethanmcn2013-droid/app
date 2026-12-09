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
    // Vercel build output — exclude so lint doesn't flood on deploy artifacts.
    ".vercel/**",
    // Deterministic browser evidence is generated locally and in CI.
    "experience/output/**",
    // Retained CommonJS review evidence is not application or maintained test code.
    "docs/projects/project-conversation/evidence/reviews/compatibility-ordering.test.cjs",
  ]),
]);

export default eslintConfig;
