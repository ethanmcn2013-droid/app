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
    // Parts of one static page. They share a scope only once they are built together.
    "experience/timeline-demo/parts/**",
    // The same for Guests, Money, Seating, Run sheet and Home: wedding-tools/build.mjs puts them together, and checks that they parse.
    "wedding-tools/{core,frame,guests,home,made,money,run,seating}/**",
    // And for the two pages that open without an account: wedding-tools/reply/build.mjs and wedding-tools/hers/build.mjs.
    "wedding-tools/{hers,reply}/*.js",
    // Made out of them by wedding-tools/engine.mjs. A test holds that it is as new as they are.
    "src/server/wedding/tools/engine.js",
    // Retained CommonJS review evidence is not application or maintained test code.
    "docs/projects/project-conversation/evidence/reviews/compatibility-ordering.test.cjs",
  ]),
]);

export default eslintConfig;
