/* ===== what an old phone doesn't have =====
   The page is for anybody's aunt, so it runs on an iPhone 6 (Safari 12) as well. How it is written is turned back by the build. What is missing is here, and nothing that the page doesn't use. A phone that can't glide shows every step at once */
(() => {
  const give = (o, k, value) => { if (o && !o[k]) Object.defineProperty(o, k, { value, writable: true, configurable: true }); };
  const at = function (i) { return this[(i = Math.trunc(i) || 0) < 0 ? this.length + i : i]; };
  give(Array.prototype, "at", at); give(String.prototype, "at", at);
  give(Object, "fromEntries", (l) => { const o = {}; for (const [k, v] of l) o[k] = v; return o; });
  give(String.prototype, "replaceAll", function (a, b) { return this.split(a).join(b); });
  if (typeof MediaQueryList !== "undefined") give(MediaQueryList.prototype, "addEventListener", function (_, f) { this.addListener(f); });
  give(Element.prototype, "getAnimations", () => []);
})();
const CAN_GLIDE = typeof Element.prototype.animate === "function" && typeof DOMMatrixReadOnly === "function" && typeof DOMRect === "function";
