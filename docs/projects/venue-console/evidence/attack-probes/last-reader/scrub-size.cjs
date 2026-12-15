/* eslint-disable @typescript-eslint/no-require-imports -- verbatim CommonJS probe kept as evidence */
// Proof-folder copy (committed 3 December 2026 by WP-RECORDS). Only the absolute App path was rewritten,
// as a path from this folder to the App root, and the ESLint line above was added. scrub-size.out.txt is
// its output from 3 December 2026.
// Estimate the minified and gzipped size of src/lib/sentry-scrub.ts if it were
// statically imported into the client Sentry init (beforeSendSpan is synchronous).
const path = require("node:path");
const fs = require("node:fs");
const zlib = require("node:zlib");
const app = path.resolve(__dirname, "../../../../../..");
const esbuild = require(path.join(app, "node_modules/.pnpm/esbuild@0.27.7/node_modules/esbuild"));
const src = fs.readFileSync(path.join(app, "src/lib/sentry-scrub.ts"), "utf8");
const out = esbuild.transformSync(src, { loader: "ts", minify: true, format: "esm", target: "es2020" });
const gz = zlib.gzipSync(out.code, { level: 9 }).length;
const br = zlib.brotliCompressSync(Buffer.from(out.code)).length;
console.log(JSON.stringify({ sourceBytes: Buffer.byteLength(src), minifiedBytes: Buffer.byteLength(out.code), gzipBytes: gz, brotliBytes: br }));
