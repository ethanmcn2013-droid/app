/* ===== the two looks, for what is made into a picture =====
   A colour in a style sheet is a name and follows by itself (light.css). A picture can't, so each is there in both: the light behind a chair, the trail of somebody on their way, and the leaves. What only one look has stands in the drawing all the time and is empty in the other.
   When the page changes its look they change places in the same frame, wherever they stand and also while Seating sleeps. What would fade to its new colour has it at once, and what moves goes on moving: nothing here has a colour written on it */
const PAGE = document.documentElement, inLight = () => PAGE.dataset.theme === "light", look = () => inLight() ? "light" : "dark"; // PAGE: the page itself, asked for once. Asleep, this tool is shown another one
/* made for the look the page has, and for the other one when that comes. As words it is the picture's address, so it goes wherever an address goes */
const inBoth = (make) => { const made = {}, pic = () => made[look()] ||= make(inLight()); pic(); return { toString: pic, made }; };
let lookWas = look(); new MutationObserver(() => {
  if (look() === lookWas) return; const now = new Map([LIGHT, TRAIL_L, TRAIL_R, SHADE, SHADE_L].map((p) => [p.made[lookWas], String(p)])); lookWas = look(); for (const e of $$("#tables .rt-glow")) if (e._of) under1(e); if (vp.on) drawVP();
  for (const e of $$("image")) { const u = now.get(e.getAttribute("href")); if (u) e.setAttribute("href", u); } for (const e of $$(".rt-leaf[data-leaf], img[data-leaf]")) { const u = leafPic(e.dataset.leaf); if (u) e.setAttribute(e.matches("img") ? "src" : "href", u); } BLOOM.relit();
  for (const a of document.getAnimations()) if (a.transitionProperty && a.pending) a.finish(); // pending: it has begun with the new look, just now
}).observe(PAGE, { attributes: true, attributeFilter: ["data-theme"] });

/* ===== the dance floor, by day =====
   Boards laid in arrows, drawn with a fine line on white, as on the plan they print. By night it is lit parquet (stage.js) */
const danceDay = (w, h) => {
  const n = 2 * Math.max(2, Math.round(w / 56)), cw = w / n, rise = cw * .6, bh = clamp(h / 15, 8, 14), box = (c, by, r) => `<rect class="${c}" x="${f2(-w / 2 + by)}" y="${f2(-h / 2 + by)}" width="${f2(w - 2 * by)}" height="${f2(h - 2 * by)}" rx="${r}"/>`; let d = "";
  for (let i = 0; i < n; i++) { const x = -w / 2 + i * cw; for (let y = -h / 2 - rise; y < h / 2; y += bh) { const [a, b] = i % 2 ? [y + rise, y] : [y, y + rise]; d += `M${f2(x)} ${f2(a)}L${f2(x + cw)} ${f2(b)}`; } if (i) d += `M${f2(x)} ${f2(-h / 2)}v${f2(h)}`; }
  return `<g class="dd"><defs><clipPath id="ddBox">${box("", 0, 6)}</clipPath></defs><path class="dd-ln" clip-path="url(#ddBox)" d="${d}"/>${box("dd-edge", 0, 6)}<rect class="dd-say" x="-46" y="-15" width="92" height="30" rx="15"/></g>`;
};
