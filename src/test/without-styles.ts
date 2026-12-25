/**
 * For a node test that draws a component: `import "@/test/without-styles"`
 * first, and import the component itself in `before`. A CSS module can't be
 * read there, and its class names mean nothing to the test.
 */
import * as nodeModule from "node:module";

type Load = (url: string, context: unknown, next: (url: string, context: unknown) => unknown) => unknown;
// Node 22 has this; the types here are Node 20's.
(nodeModule as unknown as { registerHooks: (hooks: { load: Load }) => void }).registerHooks({
  load: (url, context, next) => (url.endsWith(".css") ? { format: "commonjs", source: "module.exports = {};", shortCircuit: true } : next(url, context)),
});
