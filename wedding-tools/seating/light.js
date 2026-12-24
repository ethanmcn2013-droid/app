/* ===== the two looks, for what is made into a picture =====
   A colour in a style sheet is a name and follows by itself (light.css). A picture can't, so each is there in both: the light round a table, the light behind a chair, the trail of somebody on their way, and the leaves.
   When the page changes its look they change places in the same frame, wherever they stand and also while Seating sleeps. What would fade to its new colour has it at once, and what moves goes on moving: nothing here has a colour written on it */
const PAGE = document.documentElement, inLight = () => PAGE.dataset.theme === "light", look = () => inLight() ? "light" : "dark"; // PAGE: the page itself, asked for once. Asleep, this tool is shown another one
/* made for the look the page has, and for the other one when that comes. As words it is the picture's address, so it goes wherever an address goes */
const inBoth = (make) => { const made = {}, pic = () => made[look()] ||= make(inLight()); pic(); return { toString: pic, made }; };
/* a leaf that comes ready made is a picture for each look (leaves.js, light-leaves.js). What stands there is the picture itself, or its address where the build made a file of it */
const readyLeaf = (k, v) => { const at = (v) => v.startsWith("UklGR") ? "data:image/webp;base64," + v : v; return { dark: at(v), light: at(LEAF_DAY[k]) }; };
let lookWas = look(); new MutationObserver(() => {
  if (look() === lookWas) return; const now = new Map([GLOW, LIGHT, TRAIL_L, TRAIL_R].map((p) => [p.made[lookWas], String(p)])); lookWas = look(); leafKept = keepLeaves();
  for (const e of $$("image")) { const u = now.get(e.getAttribute("href")); if (u) e.setAttribute("href", u); } for (const e of $$(".rt-leaf[data-leaf], img[data-leaf]")) { const u = leafPic(e.dataset.leaf); if (u) e.setAttribute(e.matches("img") ? "src" : "href", u); }
  for (const a of document.getAnimations()) if (a.transitionProperty && a.pending) a.finish(); // pending: it has begun with the new look, just now
}).observe(PAGE, { attributes: true, attributeFilter: ["data-theme"] });
