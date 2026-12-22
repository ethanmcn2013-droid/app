import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

/**
 * Draws the preview picture of a published board with the real picture
 * library. It refuses layouts that a browser accepts, and only says so while
 * drawing, so nothing short of drawing it shows whether the picture works.
 */
const require = createRequire(import.meta.url);
const { build } = createRequire(require.resolve("tsx/package.json"))("esbuild");
const root = resolve(fileURLToPath(new URL("../../..", import.meta.url)));

const { outputFiles } = await build({
  stdin: { contents: `export {default as picture} from "./src/app/p/[slug]/opengraph-image";`, resolveDir: root, loader: "tsx" },
  alias: { "@": join(root, "src") },
  bundle: true, platform: "node", format: "cjs", write: false, jsx: "automatic",
  external: ["react", "next/og"],
  plugins: [{ name: "invented-boards", setup(builder) {
    builder.onResolve({ filter: /^@\/server\/db\/queries$/ }, () => ({ path: "queries", namespace: "fixture" }));
    builder.onLoad({ filter: /.*/, namespace: "fixture" }, () => ({ loader: "js", contents: `
      const board = (slug, tasks) => ({ slug, name: "The Orchard, Mara and Finn", activeDomain: "wedding", tasks: Array(tasks).fill({}) });
      export const getPublishedWorkspaceBySlug = async (slug) =>
        slug === "one" ? board(slug, 1) : slug === "many" ? board(slug, 12) : null;` }));
  } }],
});

// Loaded from inside the repository so "next/og" resolves.
const dir = mkdtempSync(join(root, "node_modules", ".picture-test-"));
const file = join(dir, "picture.cjs");
writeFileSync(file, outputFiles[0].text);
const { picture } = require(file);
rmSync(dir, { recursive: true });

for (const slug of ["one", "many", "never-published"]) {
  test(`the preview picture draws: ${slug}`, async () => {
    const response = await picture({ params: Promise.resolve({ slug }) });
    const png = Buffer.from(await response.arrayBuffer());
    assert.equal(png.subarray(1, 4).toString(), "PNG");
    assert.equal(png.readUInt32BE(16), 1200);
    assert.equal(png.readUInt32BE(20), 630);
    if (process.env.PICTURE_OUT) writeFileSync(join(process.env.PICTURE_OUT, `${slug}.png`), png);
  });
}
