import { existsSync, writeFileSync } from "node:fs";
import { buildFavicon, renderFaviconFrame } from "./favicon-artifacts.mjs";

const root = new URL("../../", import.meta.url);
const icon = await buildFavicon();
writeFileSync(new URL("src/app/favicon.ico", root), icon);
// The mark in our emails: 24px, drawn at twice its size.
writeFileSync(new URL("public/email/mark-indigo@2x.png", root), await renderFaviconFrame(48));

// The deck publisher copies assets/ references to the static mirror hosts.
const brandAssets = new URL("public/brand/assets/", root);
if (existsSync(brandAssets)) {
  writeFileSync(new URL("signal-favicon.ico", brandAssets), icon);
}
console.log(`Signal favicon generated: 16/32/48/256, ${icon.length} bytes.`);
