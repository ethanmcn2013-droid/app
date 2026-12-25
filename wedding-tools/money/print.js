/* ===== a page on paper =====
   Where the words of sheets.js stand on A4, ink on white, drawn by the same lines for the screen and for the PDF.
     sheetPages(S, id)               [{ words: [{ t, x, y, z, w, f, ink, even }], lines, paths }], in millimetres. As many pages as it takes
     sheetPicture(S, id, i, width)   a canvas of page i, that many dots wide
     sheetDrawing(S, id, i)          page i once more as live text (SVG), for a closer look: that is sharp at every size
     savePdf(S, id)                  makes the PDF and hands it over. Gives back what saveFile() says: true, "no", "wait" or "here" */
const { sheetPages, sheetPicture, sheetDrawing, savePdf } = (() => {
const A4 = [210, 297], EDGE = 18, WIDE = 174, FOOT = 275, INKS = { black: "#1c1743", grey: "#57518a", hair: "#d3cef5" } /* the ink of the light look, quieter words a lighter tone of it, and the violet of its lines: there is no gray on paper either */, FACE = '"Geist", "Noto Sans", "Microsoft YaHei", "PingFang SC", "Segoe UI", "Geeza Pro", sans-serif';
let ruler = null; const context = () => (ruler ||= document.createElement("canvas").getContext("2d"));
const set = (c, z, f, k) => { c.font = `${f} ${z * k}px ${FACE}`; if ("letterSpacing" in c) c.letterSpacing = z > 5 ? `${-.03 * z * k}px` : "0px"; }, widths = new Map();
/* in a column of figures every digit is as wide as the 0, so that thousands stand under thousands. A canvas can't be asked for that, so there they are set one by one: [what, where, where it ends] */
const evenly = (c, t) => { const nought = c.measureText("0").width; let x = 0; return t.match(/\d|\D+/g).map((s) => { const w = c.measureText(s).width, digit = /\d/.test(s), at = digit ? x + (nought - w) / 2 : x; x += digit ? nought : w; return [s, at, x]; }); };
const write = (c, w, x, y) => { if (w.even) for (const [s, at] of evenly(c, w.t)) c.fillText(s, x + at, y); else c.fillText(w.t, x, y); };
const wide = (t, z, f, even = false) => { const k = `${f}|${z}|${even}|${t}`; let w = widths.get(k); if (w == null) { const c = context(); set(c, z, f, 10); w = (even && t ? evenly(c, t).at(-1)[2] : c.measureText(t).width) / 10; if (widths.size > 4000) widths.clear(); widths.set(k, w); } return w; };
/* lines no wider than there is room. A name with no space in it is broken, never cut and never let over the edge */
const wrap = (t, z, f, room) => {
  const out = []; let line = ""; for (let word of String(t).split(" ")) {
    if (line && wide(line + " " + word, z, f) <= room) { line += " " + word; continue; } if (line) out.push(line);
    while (wide(word, z, f) > room && word.length > 1) { const l = [...word]; let n = l.length - 1; while (n > 1 && wide(l.slice(0, n).join(""), z, f) > room) n--; out.push(l.slice(0, n).join("")); word = l.slice(n).join(""); } line = word;
  }
  if (line) out.push(line); return out;
};
/* x: where a column starts. to: where a column of figures ends */
const COLS = {
  costs: [{ x: 0, w: 58 }, { x: 60, w: 37 }, { to: 124, w: 26 }, { to: 145, w: 20 }, { to: 174, w: 28 }],
  pay: [{ x: 0, w: 6 }, { x: 8, w: 34 }, { x: 44, w: 60 }, { x: 106, w: 40 }, { to: 174, w: 27 }],
  from: [{ x: 0, w: 34 }, { x: 36, w: 64 }, { x: 102, w: 44 }, { to: 174, w: 27 }],
};
/* a currency with a longer sign (US$, CHF) needs more room for each amount, and the words give it up */
const LONG = {
  costs: [{ x: 0, w: 44 }, { x: 46, w: 31 }, { to: 115, w: 36 }, { to: 145, w: 28 }, { to: 174, w: 28 }],
  pay: [{ x: 0, w: 6 }, { x: 8, w: 34 }, { x: 44, w: 54 }, { x: 100, w: 34 }, { to: 174, w: 38 }],
  from: [{ x: 0, w: 34 }, { x: 36, w: 56 }, { x: 94, w: 38 }, { to: 174, w: 40 }],
};
const Z = 3.75, LEAD = 5, PAD = 1.75;
const sheetPages = (S, id) => {
  const s = sheetOf(S, id), cols = (SIGN[S.cur].length > 1 ? LONG : COLS)[s.id], pages = []; let y = 0;
  const word = (t, x, base, z, f, ink, even = false) => { if (String(t)) pages.at(-1).words.push({ t: String(t), x, y: base, z, w: wide(String(t), z, f, even), f, ink, even }); }, line = (at, ink = "hair", h = .2, x = EDGE, to = EDGE + WIDE) => pages.at(-1).lines.push({ x, y: at, to, ink, h });
  /* one row of the table. Words are wrapped inside their own column, and figures end where the column ends */
  const cellsOf = (cells, z, f) => cells.map((t, i) => wrap(t, z, f, cols[i].w)), high = (cells, z, lead) => Math.max(...cells.map((c) => c.length)) * lead;
  const put = (cells, z, f, ink, lead) => { cells.forEach((lines, i) => lines.forEach((t, j) => { const c = cols[i], even = c.to != null, w = wide(t, z, f, even); word(t, EDGE + (even ? c.to - w : c.x), y + lead * j + lead * .74, z, f, ink, even); })); };
  const heads = () => { put(cellsOf(s.heads, 3.1, 400), 3.1, 400, "grey", 4.2); y += 6; line(y, "black", .25); };
  const page = (first) => { pages.push({ words: [], lines: [], paths: [], at: { x: 0, y: 0, k: 1 } }); y = EDGE; if (!first) heads(); };
  page(true);
  for (const l of wrap(s.title, 9, 600, WIDE)) { word(l, EDGE, y + 7.2, 9, 600, "black"); y += 10.4; } y += .8;
  for (const l of wrap(s.about, Z, 400, WIDE)) { word(l, EDGE, y + 3.6, Z, 400, "grey"); y += 5.2; } y += 7;
  const room = WIDE / Math.max(4, s.sums.length); const z = Math.min(6.4, ...s.sums.map((x) => 6.4 * (room - 4) / Math.max(1, wide(x.text, 6.4, 600)))); s.sums.forEach((x, i) => { word(x.label, EDGE + i * room, y + 3, 3.1, 400, "grey"); word(x.text, EDGE + i * room, y + 10.4, z, x.big ? 600 : 400, "black"); }); y += 14;
  if (s.note) { y += 1.6; for (const l of wrap(s.note, 3.3, 400, WIDE)) { word(l, EDGE, y + 3.2, 3.3, 400, "grey"); y += 4.8; } } y += 6;
  if (!s.parts.length) { word(s.none, EDGE, y + 4, Z, 400, "black"); }
  else heads();
  for (const p of s.parts) {
    if (p.head) { if (y + 24 > FOOT) page(); y += 6; word(p.head, EDGE, y + 3.8, 4.4, 600, "black"); const w = wide(p.sum, 4.4, 600, true); word(p.sum, EDGE + WIDE - w, y + 3.8, 4.4, 600, "black", true); y += 7; line(y); }
    for (const r of p.rows) {
      const cells = cellsOf(r.box ? ["", ...r.cells] : r.cells, Z, 400), h = high(cells, Z, LEAD) + 2 * PAD; if (y + h > FOOT) { page(); } y += PAD;
      put(cells, Z, 400, "black", LEAD); if (r.box) pages.at(-1).paths.push({ d: `M${EDGE} ${(y + .55).toFixed(2)}L${EDGE + 3.6} ${(y + .55).toFixed(2)}L${EDGE + 3.6} ${(y + 4.15).toFixed(2)}L${EDGE} ${(y + 4.15).toFixed(2)}Z`, width: .3, tone: 1 }); y += h - PAD; line(y);
    }
  }
  if (s.total) { const cells = cellsOf(s.total, Z, 600), h = high(cells, Z, LEAD) + 2 * PAD; if (y + h + 1 > FOOT + 6.5 /* it may go lower than the lines, so that it doesn't stand alone on a page */) page(); else { pages.at(-1).lines.pop(); line(y, "black", .25); } y += PAD + .6; put(cells, Z, 600, "black", LEAD); y += h; }
  /* one line, also when what they call the wedding is a whole sentence. All of it stands at the top */ const l0 = wrap(s.foot, 3, 400, WIDE - 24), foot = l0[0] + (l0.length > 1 ? "…" : "");
  pages.forEach((p, i) => { const n = pages.length > 1 ? `${i + 1} of ${pages.length}` : ""; p.words.push({ t: foot, x: EDGE, y: 285, z: 3, w: wide(foot, 3, 400), f: 400, ink: "grey" }); if (n) p.words.push({ t: n, x: EDGE + WIDE - wide(n, 3, 400), y: 285, z: 3, w: wide(n, 3, 400), f: 400, ink: "grey" }); }); return pages;
};
const paint = (c, p, k) => {
  c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = "#fff"; c.fillRect(0, 0, c.canvas.width, c.canvas.height); c.textBaseline = "alphabetic"; for (const l of p.lines) { c.fillStyle = INKS[l.ink]; c.fillRect(l.x * k, Math.round(l.y * k), (l.to - l.x) * k, Math.max(1, l.h * k)); }
  for (const w of p.words) { set(c, w.z, w.f, k); c.fillStyle = INKS[w.ink]; write(c, w, w.x * k, w.y * k); } c.save(); c.scale(k, k); c.strokeStyle = INKS.black; for (const l of p.paths) { c.lineWidth = Math.max(l.width, 1 / k); c.stroke(new Path2D(l.d)); } c.restore();
};
const faces = () => document.fonts?.load ? Promise.all([400, 600].map((f) => document.fonts.load(`${f} 20px "Geist"`))).catch(() => 0) : Promise.resolve();
const sheetPicture = (S, id, i, width) => { const c = document.createElement("canvas"), k = width / A4[0]; c.width = width; c.height = Math.round(A4[1] * k); paint(c.getContext("2d"), sheetPages(S, id)[i], k); return c; };
const sheetDrawing = (S, id, i) => {
  const p = sheetPages(S, id)[i], c = context(), n = (mm) => +(mm * 10).toFixed(1); // ten to a millimetre: no letter is smaller than 30 then, and a browser that keeps small letters readable changes none of them
  const words = p.words.map((w) => { let at = [[w.t, 0]]; if (w.even) { set(c, w.z, w.f, 10); at = evenly(c, w.t).map(([s, x]) => [s, x / 10]); } return `<text y="${n(w.y)}" font-size="${n(w.z)}" font-weight="${w.f}" fill="${INKS[w.ink]}"${w.z > 5 ? ` letter-spacing="${n(-.03 * w.z)}"` : ""}>${at.map(([s, x]) => `<tspan x="${n(w.x + x)}">${esc(s)}</tspan>`).join("")}</text>`; });
  const line = (d, ink, wide) => `<path d="${d}" fill="none" stroke="${INKS[ink]}" stroke-width="${wide}" vector-effect="non-scaling-stroke"/>`;
  return `<svg viewBox="0 0 2100 2970" font-family="${esc(FACE)}" aria-hidden="true">${p.lines.map((l) => line(`M${n(l.x)} ${n(l.y)}H${n(l.to)}`, l.ink, 1)).join("")}${p.paths.map((l) => `<g transform="scale(10)">${line(l.d, "black", 1)}</g>`).join("")}${words.join("")}</svg>`;
};
/* every line of words is drawn by itself, at 600 dots to the inch, and laid down where it stands */
const savePdf = async (S, id) => {
  await faces(); widths.clear(); const s = sheetOf(S, id), k = 600 / 25.4, one = document.createElement("canvas"), c = one.getContext("2d", { willReadFrequently: true }), pages = []; let n = 0;
  for (const p of sheetPages(S, id)) {
    const words = []; for (const w of p.words) {
      const z = w.z * k, side = Math.ceil(z * .12), up = Math.ceil(z * 1.02), across = Math.ceil(w.w * k) + 2 * side, down = up + Math.ceil(z * .34); one.width = across; one.height = down; set(c, w.z, w.f, k); c.textBaseline = "alphabetic"; write(c, w, side, up);
      words.push({ ...w, dots: { x: w.x - side / k, y: w.y - up / k, w: across / k, h: down / k, across, down, bits: inkBits(c.getImageData(0, 0, across, down).data, across, down) } }); if (++n % 12 === 0) await new Promise((r) => setTimeout(r, 0)); // a few at a time, so that the page stays alive
    }
    pages.push({ ...p, mm: A4, words });
  }
  one.width = one.height = 1; return saveFile(s.file, new Blob([await makePdf(pages, s.title)], { type: "application/pdf" }), sheetText(S, id));
};
return { sheetPages, sheetPicture, sheetDrawing, savePdf };
})();
