/* ===== the PDF =====
   The screen's own list of things to draw, painted at printing size one page at a time and wrapped in a PDF written by hand.
   Under each picture lies the same text, unseen, so a name can be searched for and copied. */
const savePDF = (() => {
const { fontAt, wideOf, leafArt, paintLeaf, painting, bytesOf, BLANK, wait } = PRINT, INCH = 25.4, UNIT = 72 / INCH, MOST = 16777216;
/* the page stays alive while this works: it stops for a moment whenever it has been busy for longer than a frame */
const breathe = () => new Promise((r) => { const t = setTimeout(r, 60); requestAnimationFrame(() => { clearTimeout(t); setTimeout(r); }); });

/* ----- painting ----- */
/* rows top to top + height of a page that is k dots to the millimetre. A canvas puts its work off until somebody looks at it, so
   one dot is read now and then: the work is done in small pieces, not all at the end */
const paintRows = async (cv, pg, k, top, pics) => {
  const c = cv.getContext("2d", { willReadFrequently: true }), y0 = top / k, y1 = (top + cv.height) / k; let t = performance.now(), n = 0;
  const rest = async (heavy) => { if (!heavy && ++n % 12) return; c.getImageData(0, 0, 1, 1); if (performance.now() - t > 14) { await breathe(); t = performance.now(); } };
  c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.fillStyle = "#fff"; c.fillRect(0, 0, cv.width, cv.height); c.setTransform(k, 0, 0, k, 0, -top); c.imageSmoothingEnabled = true; c.imageSmoothingQuality = "high";
  const line = (q) => { const p = new Path2D(q.d); if (q.fill && q.fill !== "none") { c.fillStyle = q.fill; c.fill(p); }
      if (q.stroke) { c.strokeStyle = q.stroke; c.lineWidth = q.sw; c.lineJoin = "miter"; c.miterLimit = 4; c.lineCap = q.cap || "butt"; c.setLineDash(q.dash ? q.dash.split(" ").map(Number) : []); c.stroke(p); } };
  for (const q of pg.it) if (q.low) line(q); // the ground under the painting
  for (const q of pg.it) if (q.art) {
    const a = Math.max(0, Math.floor(q.y * k - top)), z = Math.min(cv.height, Math.ceil((q.y + q.h) * k - top)), n = Math.max(1, Math.round((z - a) * q.w * k / 1.2e6));
    for (let i = 0; i < n; i++) { const u = Math.round(a + (z - a) * i / n), v = Math.round(a + (z - a) * (i + 1) / n); if (v <= u) continue; c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.beginPath(); c.rect(0, u, cv.width, v - u); c.clip(); c.setTransform(k, 0, 0, k, 0, -top); if (q.over) c.globalCompositeOperation = "multiply"; c.drawImage(pics[q.art], q.x, q.y, q.w, q.h); c.restore(); await rest(true); }
  }
  for (const q of pg.it) {
    if (q.screen) continue; // the crease is only on the screen
    if (q.leaf) {
      if (q.y > y1 || q.y + q.h < y0) continue; c.save(); if (q.r) { c.translate(q.x + q.w / 2, q.y + q.h / 2); c.rotate(q.r * Math.PI / 180); c.translate(-q.w / 2, -q.h / 2); } else c.translate(q.x, q.y); c.scale(q.s, q.s); paintLeaf(c, leafArt(q.leaf, q.mini)); c.restore(); await rest(!q.mini);
    } else if (q.d && !q.low) line(q);
  }
  // words are set at their true number of dots, so every letter is as sharp as the paper allows
  c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.textBaseline = "alphabetic"; c.textAlign = "left"; if ("textRendering" in c) c.textRendering = "geometricPrecision";
  for (const q of pg.it) if (q.t != null && !q.say && q.y - 1.4 * q.z < y1 && q.y + .6 * q.z > y0) {
    c.font = fontAt(q.f, q.z * k); c.fillStyle = q.c; const x = q.x * k, y = q.y * k - top; if (q.r) { c.save(); c.translate(q.rx * k, q.ry * k - top); c.rotate(q.r * Math.PI / 180); c.translate(-q.rx * k, top - q.ry * k); }
    // a letter on its own is given a space after it: one browser engine draws a single letter without looking at the kind of figures asked for
    if (!q.ls) c.fillText(q.t.length > 1 ? q.t : q.t + " ", x, y); else { let s = "", n = 0; for (const ch of q.t) { c.fillText(ch, x + c.measureText(s).width + n++ * q.ls * q.z * k, y); s += ch; } }
    if (q.r) c.restore(); await rest();
  }
};
const jpeg = (cv, q) => new Promise((ok, no) => cv.toBlob((b) => b ? b.arrayBuffer().then((a) => ok(new Uint8Array(a)), no) : no(new Error("no picture")), "image/jpeg", q));
/* the way across a page that touches nothing: [from, to, height] for each column of names, as near to y as it can be. A sheet in
   two pictures is joined there, because a join that runs through a name shows when somebody looks at the PDF small */
const joinAt = (pg, y, far) => {
  const box = pg.it.flatMap((q) => q.art ? [] : q.leaf ? [[q.x, q.x + q.w, q.y, q.y + q.h]] : q.t != null ? [[q.x, q.x + q.w, q.y - q.z, q.y + .4 * q.z]] : q.box ? [q.box] : []).filter((b) => b[3] > y - far && b[2] < y + far), cols = [];
  for (const b of box.sort((p, q) => p[0] - q[0])) { const c = cols[cols.length - 1]; if (c && b[0] < c.x1 + 2) { c.x1 = Math.max(c.x1, b[1]); c.l.push(b); } else cols.push({ x0: b[0], x1: b[1], l: [b] }); }
  const out = cols.map(({ l }) => { let best = null; for (let d = 0; d <= far - 2; d += .5) for (const v of [y - d, y + d]) { const n = l.filter((b) => b[2] < v && b[3] > v).length; if (!best || n < best.n) best = { v, n }; } return best.v; });
  return cols.length ? cols.map((c, i) => [i ? (cols[i - 1].x1 + c.x0) / 2 : 0, i < cols.length - 1 ? (c.x1 + cols[i + 1].x0) / 2 : pg.w, out[i]]) : [[0, pg.w, y]];
};
/* one page as a picture, or as two when it is more than one canvas may hold on a phone. The upper one lies over the lower one and
   is cut along the join */
const picture = async (hold, pg, pics) => {
  const big = pg.w > 400, k = (big ? 200 : 300) / INCH, W = Math.round(pg.w * k), H = Math.round(pg.h * k), cv = hold.children[pg.upright ? 1 : 0], cut = W * H > MOST ? joinAt(pg, pg.h / 2, (MOST / W - H / 2) / k - 4) : null, v = cut?.map((c) => c[2]), out = [];
  for (const [a, b] of cut ? [[Math.floor((Math.min(...v) - 2) * k), H], [0, Math.ceil((Math.max(...v) + 2) * k)]] : [[0, H]]) { cv.width = W; cv.height = b - a; await paintRows(cv, pg, k, a, pics); out.push({ w: W, h: b - a, y: (H - b) / H, part: (b - a) / H, cut: a ? null : cut, data: await jpeg(cv, big ? .92 : .94) }); await breathe(); }
  if (pg.bleed) { // past the edge of the card it goes on as in a mirror, so a leaf that is cut there is still a leaf when the knife is a hair off
    const b = Math.round(pg.bleed * k), o = document.createElement("canvas"), c = o.getContext("2d"), X = W + 2 * b, Y = H + 2 * b; o.width = X; o.height = Y; const at = (...m) => c.setTransform(...m);
    c.drawImage(cv, b, b); at(-1, 0, 0, 1, b, 0); c.drawImage(cv, 0, 0, b, H, 0, b, b, H); at(-1, 0, 0, 1, W + 2 * b, 0); c.drawImage(cv, W - b, 0, b, H, 0, b, b, H); at(1, 0, 0, -1, 0, b); c.drawImage(o, 0, b, X, b, 0, 0, X, b); at(1, 0, 0, -1, 0, H + 2 * b); c.drawImage(o, 0, H, X, b, 0, 0, X, b);
    out[0] = { ...out[0], w: X, h: Y, data: await jpeg(o, .94) }; o.width = o.height = 0; }
  cv.width = cv.height = 0; return out;
};

/* ----- writing it down ----- */
const ascii = (s) => Uint8Array.from(s, (c) => c.charCodeAt(0)), n2 = (v) => String(+v.toFixed(3)), hex4 = (n) => n.toString(16).toUpperCase().padStart(4, "0"), utf16 = (s) => Array.from({ length: s.length }, (_, i) => hex4(s.charCodeAt(i))).join("");
const RIGHT = /[\u0590-\u08ff\ufb1d-\ufdff\ufe70-\ufefc]/;
const write = (pages, shots, title) => {
  const out = [], at = []; let pos = 0; const add = (b) => { if (typeof b === "string") b = ascii(b); out.push(b); pos += b.length; };
  const obj = (n, dict, data) => { at[n] = pos; add(`${n} 0 obj\n`); if (!data) add(`${dict}\nendobj\n`); else { if (typeof data === "string") data = ascii(data); add(`<< ${dict} /Length ${data.length} >>\nstream\n`); add(data); add("\nendstream\nendobj\n"); } };
  add("%PDF-1.7\n%\xE2\xE3\xCF\xD3\n");
  // every different letter gets a number of its own; the widths are the real ones, so marking a name marks where it stands
  const ids = new Map(), wide = [], idOf = (ch) => { let i = ids.get(ch); if (!i) { ids.set(ch, i = ids.size + 1); wide.push(Math.round(wideOf(ch, 1000, "r"))); } return i; };
  let next = 10; const kids = pages.map((pg, i) => {
    const w = pg.w * UNIT, h = pg.h * UNIT, b = (pg.bleed || 0) * UNIT, me = next++, text = next++, ims = shots[i].map((s) => { const n = next++; obj(n, `/Type /XObject /Subtype /Image /Width ${s.w} /Height ${s.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode`, s.data); return n; });
    const edge = (l) => `0 ${n2(h)} m ${l.map(([x0, x1, y]) => `${n2(x0 * UNIT)} ${n2(h - y * UNIT)} l ${n2(x1 * UNIT)} ${n2(h - y * UNIT)} l`).join(" ")} ${n2(w)} ${n2(h)} l h W n `;
    let c = (b ? `1 0 0 1 ${n2(b)} ${n2(b)} cm\n` : "") + shots[i].map((s, j) => `q ${s.cut ? edge(s.cut) : ""}${n2(w + 2 * b)} 0 0 ${n2(h * s.part + 2 * b)} ${n2(-b)} ${n2(h * s.y - b)} cm /I${j} Do Q`).join("\n") + "\nBT 3 Tr\n";
    for (const q of pg.it) if (q.t != null && !q.say && q.t.trim()) {
      let l = [...q.t]; if (RIGHT.test(q.t)) l = l.reverse(); const l2 = l.map(idOf), own = l2.reduce((n, id) => n + wide[id - 1], 0) / 1000 * q.z; if (!own) continue;
      const a = (q.r || 0) * Math.PI / 180, cs = Math.cos(a), sn = Math.sin(a), dx = q.x - (q.rx || 0), dy = q.y - (q.ry || 0), [X, Y] = q.r ? [q.rx + dx * cs - dy * sn, q.ry + dx * sn + dy * cs] : [q.x, q.y]; // words that lean with their table
      c += `/F ${n2(q.z * UNIT)} Tf ${n2(100 * q.w / own)} Tz ${q.r ? [cs, -sn, sn, cs].map(n2).join(" ") : "1 0 0 1"} ${n2(X * UNIT)} ${n2(h - Y * UNIT)} Tm <${l2.map(hex4).join("")}> Tj\n`;
    }
    obj(text, "", c + "ET"); obj(me, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${n2(w + 2 * b)} ${n2(h + 2 * b)}]${b ? ` /BleedBox [0 0 ${n2(w + 2 * b)} ${n2(h + 2 * b)}]` : ""} /TrimBox [${n2(b)} ${n2(b)} ${n2(w + b)} ${n2(h + b)}] /Resources << /XObject << ${ims.map((n, j) => `/I${j} ${n} 0 R`).join(" ")} >> /Font << /F 4 0 R >> >> /Contents ${text} 0 R >>`); return me;
  });
  const letters = [...ids.keys()], sets = []; for (let i = 0; i < letters.length; i += 100) sets.push(letters.slice(i, i + 100).map((ch, j) => `<${hex4(i + j + 1)}> <${utf16(ch)}>`)); const blank = bytesOf(BLANK), d = new Date().toISOString().replace(/[-:T]/g, "").slice(0, 14), id = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");
  obj(1, "<< /Type /Catalog /Pages 2 0 R /Lang (en-IE) /ViewerPreferences << /DisplayDocTitle true /PrintScaling /None >> >>");
  obj(2, `<< /Type /Pages /Count ${kids.length} /Kids [${kids.map((n) => n + " 0 R").join(" ")}] >>`);
  obj(3, `<< /Title <FEFF${utf16(title)}> /Creator (Signal Studio) /Producer (Signal Studio) /CreationDate (D:${d}Z) >>`);
  obj(4, "<< /Type /Font /Subtype /Type0 /BaseFont /Blank /Encoding /Identity-H /DescendantFonts [5 0 R] /ToUnicode 9 0 R >>");
  obj(5, `<< /Type /Font /Subtype /CIDFontType2 /BaseFont /Blank /CIDSystemInfo << /Registry (Adobe) /Ordering (Identity) /Supplement 0 >> /FontDescriptor 6 0 R /CIDToGIDMap 8 0 R /DW 500 /W [1 [${wide.join(" ")}]] >>`);
  obj(6, "<< /Type /FontDescriptor /FontName /Blank /Flags 4 /FontBBox [0 -300 1000 900] /ItalicAngle 0 /Ascent 900 /Descent -300 /CapHeight 650 /StemV 80 /FontFile2 7 0 R >>");
  obj(7, `/Length1 ${blank.length}`, blank);
  obj(8, "", Uint8Array.from({ length: 2 * letters.length + 2 }, (_, i) => i % 2));
  obj(9, "", `/CIDInit /ProcSet findresource begin\n12 dict begin\nbegincmap\n/CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def\n/CMapName /Adobe-Identity-UCS def\n/CMapType 2 def\n1 begincodespacerange\n<0000> <FFFF>\nendcodespacerange\n${sets.map((s) => `${s.length} beginbfchar\n${s.join("\n")}\nendbfchar\n`).join("")}endcmap\nCMapName currentdict /CMap defineresource pop\nend\nend`);
  const start = pos; add(`xref\n0 ${next}\n0000000000 65535 f \n${Array.from({ length: next - 1 }, (_, i) => String(at[i + 1]).padStart(10, "0") + " 00000 n \n").join("")}trailer\n<< /Size ${next} /Root 1 0 R /Info 3 0 R /ID [<${id}> <${id}>] >>\nstartxref\n${start}\n%%EOF\n`);
  return new Blob(out, { type: "application/pdf" });
};
const make = async (pages, title, step) => {
  const hold = document.createElement("div"), pics = {}, shots = []; hold.setAttribute("aria-hidden", "true"); hold.style.cssText = "position:absolute;width:0;height:0;overflow:hidden"; hold.innerHTML = `<canvas></canvas><canvas style="font-variant-numeric:lining-nums"></canvas>`; document.body.append(hold);
  try {
    for (const k of new Set(pages.flatMap((p) => p.it.map((q) => q.art).filter(Boolean)))) pics[k] = await painting(k);
    for (let i = 0; i < pages.length; i++) { step?.(i + 1); await breathe(); shots.push(await picture(hold, pages[i], pics)); }
    return write(pages, shots, title);
  } finally { hold.remove(); for (const k in pics) pics[k].close?.(); }
};

/* ----- handing it over ----- */
const framed = window.top !== window, NO_WAY = "This page can't save files here. Open it in your browser to save the PDF.";
/* a page shown inside Claude saves through Claude. It is asked for once, early, and kept */
let known = !window.claude?.use, hands = null; const asked = known ? Promise.resolve(null) : Promise.resolve().then(() => window.claude.use("downloads")).then((d) => { known = true; return hands = d || null; }, () => { known = true; return null; });
/* the one just made, or being made, so trying again does not mean waiting again, and it can be begun before anybody asks */
let last = null; const begin = ({ key, pages, title }) => { if (last?.key === key) return last; const me = last = { key, step: null }; me.made = make(pages(), title, (i) => me.step?.(i)); me.made.catch(() => { if (last === me) last = null; }); return me; };
const save = async ({ key, pages, name, about, title, step }) => {
  if (known && !hands && framed) return { text: NO_WAY };
  const job = begin({ key, pages, title }); job.step = step; return hand(await job.made, name, about);
};
/* one page as a JPEG, as sharp as it is in the PDF: an A6 card is 1240 by 1748. On a phone it goes to the list of those it can be sent to, and everywhere else where a PDF goes. send: they are on a phone */
save.picture = async ({ page, name, title, send }) => {
  if (known && !hands && framed) return { text: NO_WAY.replace("the PDF", "the picture") };
  const hold = document.createElement("div"), pics = {}; hold.setAttribute("aria-hidden", "true"); hold.style.cssText = "position:absolute;width:0;height:0;overflow:hidden"; hold.innerHTML = `<canvas></canvas><canvas style="font-variant-numeric:lining-nums"></canvas>`; /* the figures stand on their line here too: see make() */ document.body.append(hold); let one;
  try { for (const k of new Set(page.it.map((q) => q.art).filter(Boolean))) pics[k] = await painting(k); [one] = await picture(hold, { ...page, bleed: 0 }, pics); } finally { hold.remove(); for (const k in pics) pics[k].close?.(); }
  const blob = new Blob([one.data], { type: "image/jpeg" });
  if (send && !hands && window.File) { const files = [new File([blob], name, { type: "image/jpeg" })]; if (navigator.canShare?.({ files })) try { await navigator.share({ files, title }); return { ok: true, text: "" }; } catch (e) { if (e?.name === "AbortError") return { text: "" }; } }
  return hand(blob, name, `${one.w} by ${one.h} pixels, ready to send`);
};
const hand = async (blob, name, about) => {
  const done = { ok: true, text: `Look in your downloads for ${name.replace(/-/g, "\u2060-\u2060")}. ${about}.` };
  const d = known ? hands : await Promise.race([asked, wait(8000).then(() => null)]);
  if (d) try { const r = await d.save({ filename: name, data: blob }); if (r?.status && r.status !== "saved") return { text: `${name} was not saved.` }; return done; } catch (e) {
    const c = e?.code; if (c === "declined") return { text: `${name} was not saved.` }; if (c === "rate_limited") return { text: "That was a lot of files at once. Wait a minute, then try again." }; if (c === "too_large") return { text: "This PDF is too large to save here. Open the page in your browser to save it." }; if (framed) return { text: NO_WAY };
  }
  if (framed) return { text: NO_WAY };
  const a = document.createElement("a"), url = URL.createObjectURL(blob); a.href = url; a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 60000);
  // the browser takes it from here, so this says no more than where to look
  return done;
};
save.ahead = (job) => { if (!(known && !hands && framed)) begin(job); };
return save;
})();
