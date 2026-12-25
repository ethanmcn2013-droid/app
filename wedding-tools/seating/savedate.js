/* ===== 6. the save the date, A6 =====
   The first card out the door, months before the invitation: the two names, the day and the place, and that the invitation follows. It is made here, saved as a PDF for the printer or as a picture to send.
   It has three looks, and each is a file of its own in seating/save: leaves, their photo, their photo drawn as one line. A look is a function (kit, D, w, h) that gives back one paper().
     D    what is on it: { names: ["Mara", "Finn"] or null, line: "Mara & Finn", day: { week: "Saturday", n: 3, month: "October", year: 2026, words: "Saturday 3 October 2026" } or null, place: "The Orchard" or "", photo: PHOTO or null }
     w, h the size in mm: 105 by 148 standing, 148 by 105 lying
     PHOTO.faces: where the two of them are, each [x, y] from 0 to 1, as well as it can be told; it may be empty. kit.px: how many dots a mm has on this sheet, below 6 for the small ones beside it. kit.screens: there when four are on a sheet; what a look puts there under the name of its painting is shown on the screen instead of it, and the PDF keeps the painting
     pg.bleed: so many mm more all round in the PDF, for a print shop to trim (pdf.js). The picture to send has none
     PHOTO { id, img, w, h, at: [x, y], zoom }   at: the point between their faces, each from 0 to 1. zoom: how much closer they have brought it, 1 or more; a look that has a zoom of its own takes this one times its own. kit.cut(photo, w, h, { at, zoom }) gives the name of a painting for pg.art(), cut to that shape round that point. kit.tones(photo, n, m, { at, zoom }) gives n by m numbers from 0 (black) to 1 (white)
     pg.photo { x, y, w, h, clip }   where on the card the photo can be taken hold of. It is found by itself (the painting that was cut, or the longest line); a look only says it when that would be wrong. clip: the CSS shape the photo has there while it is moved
   kit: the functions of print.js, by the names they have there. What comes back is what print.js needs of every paper.
   Before there is a photo of theirs a look gets one of ours: a pair of leaves, so that nothing on the card is ever broken. blank: true says so */

/* ----- what can be said and reckoned without a page (build/save.test.mjs) ----- */
/* the card as words, for a chat. Whatever isn't known is left out, and it is a sentence all the same */
const saveWords = ({ names, day, place }) => `Save the date! ${names ? `${names[0]} and ${names[1]} are` : "We are"} getting married${day ? ` on ${day.words}` : ""}${place ? ` at ${place}` : ""}. Invitation to follow.`;
/* a line or a shape, k times as large and moved. Capitals say where, small letters how far, so those only grow */
const saveMoved = (d, k, ox, oy) => d.replace(/([a-z])([^a-z]*)/gi, (_, c, s) => {
  const n = (s.match(/-?(?:\d+\.?\d*|\.\d+)/g) || []).map(Number), C = c.toUpperCase(), at = c === C, r = (v) => +v.toFixed(3), X = (v) => r(v * k + (at ? ox : 0)), Y = (v) => r(v * k + (at ? oy : 0));
  return c + n.map((v, i) => (C === "H" ? X(v) : C === "V" ? Y(v) : C === "A" ? [r(v * k), r(v * k), v, v, v, X(v), Y(v)][i % 7] : i % 2 ? Y(v) : X(v))).join(" ");
});
/* Four of them on a sheet of A4, each with white all round it. A photo or a leaf that runs to the edge of the card would be cut off by a printer at home, which doesn't reach the edge of the sheet, and beside another card one slip of the knife would show a strip of that. So each is a hair smaller than A6, which goes into the
   same envelope, and short lines outside its corners say where to cut. Gives how large they are, where, and the lines */
const saveFour = (w, h) => {
  const [W, H] = w > h ? [297, 210] : [210, 297], k = .92, g = 4, cw = w * k, ch = h * k, mx = (W - 2 * cw - g) / 2, my = (H - 2 * ch - g) / 2, xs = [mx, mx + cw, mx + cw + g, mx + 2 * cw + g], ys = [my, my + ch, my + ch + g, my + 2 * ch + g], runs = (a, b, c) => [[Math.max(.6, a - 4.6), a - 1], [b + .9, b + g - .9], [c + 1, c + 4.6]];
  return { W, H, k, w: cw, h: ch, at: [[mx, my], [xs[2], my], [mx, ys[2]], [xs[2], ys[2]]], marks: [...xs.flatMap((x) => runs(my, ys[1], ys[3]).map(([a, b]) => [x, a, x, b])), ...ys.flatMap((y) => runs(mx, xs[1], xs[3]).map(([a, b]) => [a, y, b, y]))] };
};

/* It is the first thing to print when the day is more than 150 days away and nobody but the two of them has a chair */
const saveFirst = ({ today, day }, tables, couple) => !!day && Date.parse(day) - Date.parse(today) > 150 * 864e5 && !tables.some((t) => t.seats.some((id) => id && !couple.includes(id)));

const saveDate = (kit) => {
const { paper, painted } = kit, K = () => kit.tools(), LOOKS = { leaves: SAVE_LEAVES, photo: SAVE_PHOTO, drawn: SAVE_DRAWN }, NAMES = { leaves: "Leaves", photo: "Your photo", drawn: "Drawn" }, KEEP = "signal-wedding-save-the-date";
let look = "leaves", per = "a6"; try { const o = JSON.parse(localStorage.getItem(KEEP)); if (LOOKS[o?.look]) look = o.look; if (o?.per === "a4") per = "a4"; } catch { /* nothing is kept here */ } { const q = new URLSearchParams(location.search).get("look"); if (LOOKS[q]) look = q; }
const keep = () => { try { localStorage.setItem(KEEP, JSON.stringify({ look, per })); } catch { /* then it is for now only */ } };

/* ----- their photo -----
   It is chosen on this computer and stays on it, in the browser's own store, one for each wedding. Nothing is sent anywhere. What is kept is a copy at printing size, written anew: where and when it was taken is not in it any more */
let photo = null, turned = 0, whose, known = false; const ownKey = () => ("wedding" in CORE.core.ways ? CORE.core.ways.wedding || null : CORE.name || "own") /* null: nothing of theirs is kept in this browser, so the photo isn't either */, here = () => S.view === "print" && S.doc === "save" && !!$("#pCard"), redraw = (o = {}) => { if (S.view !== "print" || !$("#pCard")) return; K().drawPrint(o); if (isPhone() && S.doc === "save") setHTML($("#aside"), onPhone()); }; // on a phone the line over the card says what can be done with the photo: it changes in the same moment
const shelf = (mode, f) => new Promise((ok, no) => { const r = indexedDB.open("signal-wedding-photos", 1); r.onupgradeneeded = () => r.result.createObjectStore("photos"); r.onerror = () => no(r.error); r.onsuccess = () => { const db = r.result, t = db.transaction("photos", mode), q = f(t.objectStore("photos")), end = (g, v) => { db.close(); g(v); }; t.oncomplete = () => end(ok, q.result); t.onerror = t.onabort = () => end(no, t.error); }; });
const opened = async (src, { at, zoom, id = "own" } = {}) => { const img = new Image(), url = typeof src === "string" ? src : URL.createObjectURL(src); img.src = url; await img.decode(); const p = { id: id + ++turned, img, url, blob: src, w: img.naturalWidth, h: img.naturalHeight, zoom }; Object.assign(p, facesAt(p), at && { at, zoom: 1 }, zoom && { zoom }); p.zoom ||= 1; return p; };
const store = () => { if (!photo || photo.lent || !whose) return; const { blob, at, zoom } = photo; shelf("readwrite", (s) => s.put({ blob, at, zoom }, whose)).catch(() => 0); };
/* another wedding is open: its own photo, or none */
const mine = () => {
  const w = ownKey(); if (w === whose) return; whose = w; if (photo?.lent) return; photo = null; known = !w; if (!w) return;
  shelf("readonly", (s) => s.get(w)).then((o) => (o?.blob ? opened(o.blob, o) : null)).catch(() => null).then((p) => { if (whose !== w || photo) return; known = true; if (p) photo = p; if (p || needs()) redraw(); });
  setTimeout(() => { if (whose === w && !known) { known = true; redraw(); } }, 900); // a store that never answers doesn't keep them from choosing one
};
/* lent: the test pages and the sample have one there before anything runs: { src, at, id } */
const take = ({ src, at, id }) => opened(src, { at, id }).then((p) => { p.lent = true; photo = p; known = true; redraw(); return true; }, () => false);
if (window.SAVE_PHOTO1) take(window.SAVE_PHOTO1); window.SAVE_TAKE = take; // for the pictures of the checks
/* Where the two of them are, as well as that can be told without knowing a face. The colour of skin lies in patches. The two strongest are taken, those that are high in the picture and near its middle before the others, because hands and tables lie lower, if they fit into the picture together. It aims at the middle between them, so that nobody is cut off. If there is hardly any skin they are small and far away, and the picture comes closer; if there is none, they stand in the middle.
   Whoever sees it otherwise moves the photo */
const facesAt = (p) => {
  const n = 96, tall = clamp(p.h / p.w, .3, 1.9), m = Math.round(n * tall), cv = document.createElement("canvas"), c = cv.getContext("2d", { willReadFrequently: true }), W = [], l = []; cv.width = n; cv.height = m; c.imageSmoothingQuality = "high"; c.drawImage(p.img, 0, 0, n, m); const d = c.getImageData(0, 0, n, m).data;
  for (let i = 0; i < n * m; i++) { const [r, g, b] = [d[4 * i], d[4 * i + 1], d[4 * i + 2]], y = .299 * r + .587 * g + .114 * b, cr = 128 + .5 * r - .419 * g - .081 * b, cb = 128 - .169 * r - .331 * g + .5 * b, s = (r - b) / Math.max(1, r), v = (Math.floor(i / n) + .5) / m; if (y > 58 && y < 246 && cr > 137 && cr < 172 && cb > 84 && cb < 126 && s > .12 && s < .72) W.push([(i % n + .5) / n, v * tall, (1 - .9 * clamp((v - .42) / .34, 0, 1)) * Math.min(1, y / 130)]); }
  const near = (x, y) => { let s = 0, X = 0, Y = 0; for (const [u, v, w] of W) { const e = (u - x) ** 2 + (v - y) ** 2; if (e > .025) continue; const a = w * Math.exp(-e / .0048); s += a; X += a * u; Y += a * v; } return s > 0 ? [X / s, Y / s, s] : null; };
  for (let x = .06; x < 1; x += .11) for (let y = .08; y < .8; y += .12) { let a = near(x, y * tall); for (let i = 0; a && i < 24; i++) { const b = near(a[0], a[1]), far = Math.hypot(b[0] - a[0], b[1] - a[1]); a = b; if (far < .0012) break; } if (a && !l.some((b) => Math.hypot(a[0] - b[0], a[1] - b[1]) < .085)) l.push(a); }
  const all = l.map(([x, y, s]) => ({ x, y: y / tall, s, w: s * Math.exp(-(((x - .5) / .36) ** 2)) * (1.2 - y / tall) })).sort((a, b) => b.w - a.w), top = all[0]; if (!top || top.s < 1.2) return { at: [.5, .44], zoom: 1, faces: [] }; if (top.s < 12) return { at: [top.x + .03, Math.min(.8, top.y + .1)].map((v) => +v.toFixed(4)), zoom: 1.6, faces: [[top.x + .03, top.y]] };
  const head = all.slice(0, 2).reduce((a, b) => (b.y < a.y && b.w > .36 * top.w ? b : a)), two = all.slice(0, 2).filter((q) => q === head || q.w > .36 * top.w && Math.abs(q.x - head.x) < .86 * tall && q.y - head.y < .36).sort((a, b) => a.x - b.x); // what lies far under a head are hands
  const sum = two.reduce((n, q) => n + q.w, 0), mean = (k) => two.reduce((n, q) => n + q[k] * q.w, 0) / sum, [a, b = a] = two, lean = Math.sign(b.x - a.x) * clamp(.1 * (a.y - b.y), -.025, .025) ; /* an arch and a circle are narrow at the top: a little towards the higher head */ return { at: [((two[0].x + two.at(-1).x) / 2 + mean("x")) / 2 + lean, mean("y") - (two.length < 2 ? .05 : 0)].map((v) => +clamp(v, .06, .94).toFixed(4)), zoom: 1, faces: two.map((q) => [q.x, q.y]) };
};
const MOST = 2600, smaller = async (file) => { // as large as the largest it is ever printed, on white
  let im, w, h; try { im = await createImageBitmap(file, { imageOrientation: "from-image" }); [w, h] = [im.width, im.height]; } catch { im = new Image(); im.src = URL.createObjectURL(file); await im.decode(); [w, h] = [im.naturalWidth, im.naturalHeight]; }
  const k = Math.min(1, MOST / Math.max(w, h)), cv = document.createElement("canvas"), c = cv.getContext("2d"); cv.width = Math.round(w * k); cv.height = Math.round(h * k); c.fillStyle = "#fff"; c.fillRect(0, 0, cv.width, cv.height); c.imageSmoothingQuality = "high"; c.drawImage(im, 0, 0, cv.width, cv.height); im.close?.(); const b = await new Promise((r) => cv.toBlob(r, "image/jpeg", .92)); if (!b) throw new Error("no picture"); return b;
};
/* from: where it was let go over the card, so it goes to its place from there */
const choose = async (file, from) => {
  if (!file) return; if (file.type && !/^image\//.test(file.type)) return K().say("That file isn't a picture.");
  try { const p = await opened(await smaller(file)); settle(true); photo = p; known = true; } catch (e) { console.warn(e); return K().say("This picture can't be opened here. A JPEG will do."); }
  store(); if (look === "leaves") { pick("photo", from); } else { const el = from && here() && sheetEl(), old = el ? photosOn(el).map((n) => n.cloneNode()) : []; redraw(); after1(from, old); } $("#pSay").textContent = "Your photo is on the card. It stays on this computer.";
};
const ask = () => { const i = document.createElement("input"); i.type = "file"; i.accept = "image/*"; i.hidden = true; i.addEventListener("change", () => { const f = i.files[0]; i.remove(); choose(f); }); i.addEventListener("cancel", () => i.remove()); document.body.append(i); i.click(); };
const takeOut = () => { settle(true); photo = null; if (whose) shelf("readwrite", (s) => s.delete(whose)).catch(() => 0); redraw({ how: "all" }); $("#pSay").textContent = "Your photo is off the card, and off this computer's copy."; };
const needs = (k = look) => k !== "leaves" && !photo;

/* Until there is one: the light that falls through leaves, very pale, with its middle left free for what is to be pressed. Where a photo is drawn as a line, the line draws two of the sign's sprays, one from above and one from below: that is what it can do */
let dressed = 0; const ours = {}; const blank = (k) => ours[k] ||= (() => {
  const n = 1200, line = k === "drawn", cv = document.createElement("canvas"), c = cv.getContext("2d"), leaf = (g, kind, size, x, y, r) => { const art = kit.leafArt(kind), [a, b, p, q] = art.box, z = size / Math.max(p - a, q - b); g.save(); g.translate(x, y); g.rotate(r * Math.PI / 180); g.scale(z, z); g.translate(-(p - a) / 2, -(q - b) / 2); K().paintLeaf(g, art); g.restore(); }; let here = ""; cv.width = cv.height = n;
  if (line) { const l = ["a", "d"].map((q) => K().pics.get("a-" + q)); c.fillStyle = "#fff"; c.fillRect(0, 0, n, n); if (l.every((q) => q?.complete && q.naturalWidth)) { here = "w"; c.globalCompositeOperation = "multiply"; const [p, q] = l, u = n * .94, v = n * .74; c.drawImage(p, -n * .015, -n * .02, u, u * p.naturalHeight / p.naturalWidth); c.drawImage(q, n * 1.02 - v, n * 1.02 - v * q.naturalHeight / q.naturalWidth, v, v * q.naturalHeight / q.naturalWidth); } else if (!dressed) Promise.all(["a-a", "a-d"].map((q) => K().want(q, true))).then(() => { if (dressed) return; dressed = 1; delete ours[k]; if (needs()) redraw(); }, () => 0); } else {
    const g = c.createLinearGradient(0, 0, n * .5, n), m = 150, s = document.createElement("canvas"), o = s.getContext("2d"), up = (from, size) => { const e = document.createElement("canvas"), q = e.getContext("2d"); e.width = e.height = size; q.imageSmoothingQuality = "high"; q.drawImage(from, 0, 0, size, size); return e; }; for (const [t, v] of [[0, "#f7fbf8"], [.55, "#e9f4ee"], [1, "#dcece3"]]) g.addColorStop(t, v); c.fillStyle = g; c.fillRect(0, 0, n, n); s.width = s.height = m;
    for (const [kind, size, x, y, r] of [["hazel", 92, 14, 22, 128], ["beech", 70, 62, 2, 196], ["hazel", 78, -2, 84, 74], ["beech", 88, 138, 132, -46], ["hazel", 74, 92, 156, 14], ["beech", 62, 152, 84, -92]]) leaf(o, kit.TREE?.[kind] ? kind : "hazel", size, x, y, r);
    c.globalAlpha = .17; c.imageSmoothingQuality = "high"; c.drawImage(up(up(up(s, 64), 160), 420), 0, 0, n, n); }
  return { id: "ours-" + k + here, img: cv, w: n, h: n, at: [.5, .5], zoom: 1, blank: true };
})();

/* a photo cut to a shape, as one more painting. The last few are kept, for the sheets that still show them */
let asked = null, sharp = 300 / 25.4; const screens = {}, cuts = [], r4 = (v) => Math.round(v * 1e4);
const cut = (ph, w, h, { at = ph.at, zoom = ph.zoom || 1, px = sharp } = {}) => {
  const key = `photo-${ph.id}${px < 6 ? "s" : ""}-${[w, h, ...at, zoom].map(r4).join("-")}`; asked = { ph, cut: key, at, zoom }; if (painted[key]) return key; const W = Math.round(w * px), H = Math.round(h * px), k = Math.max(W / ph.w, H / ph.h) * zoom, x = clamp(W / 2 - at[0] * ph.w * k, W - ph.w * k, 0), y = clamp(H / 2 - at[1] * ph.h * k, H - ph.h * k, 0), cv = document.createElement("canvas"); cv.width = W; cv.height = H;
  const c = cv.getContext("2d"); c.imageSmoothingQuality = "high"; c.drawImage(ph.img, x, y, ph.w * k, ph.h * k); painted[key] = cv.toDataURL("image/jpeg", .92); cuts.push(key); while (cuts.length > 18) { const old = cuts.shift(); delete painted[old]; K().pics.delete("a-" + old); } return key;
};
/* how light it is, n across and m down */
const tones = (ph, n, m, { at = ph.at, zoom = ph.zoom || 1 } = {}) => { asked = { ph, at, zoom }; const cv = document.createElement("canvas"), k = Math.max(n / ph.w, m / ph.h) * zoom, x = clamp(n / 2 - at[0] * ph.w * k, n - ph.w * k, 0), y = clamp(m / 2 - at[1] * ph.h * k, m - ph.h * k, 0); cv.width = n; cv.height = m; const c = cv.getContext("2d", { willReadFrequently: true }); c.imageSmoothingQuality = "high"; c.drawImage(ph.img, x, y, ph.w * k, ph.h * k); const d = c.getImageData(0, 0, n, m).data; return Float32Array.from({ length: n * m }, (_, i) => (.299 * d[4 * i] + .587 * d[4 * i + 1] + .114 * d[4 * i + 2]) / 255); };

/* ----- the card ----- */
const facts = (k) => { const d = DAY1?.day && new Date(DAY1.day + "T00:00:00Z"); return { names: Couple.known(DAY1) ? DAY1.couple : null, line: kit.over(true), day: d ? { week: WEEK[d.getUTCDay()], n: d.getUTCDate(), month: MONTH[d.getUTCMonth()], year: d.getUTCFullYear(), words: DATE } : null, place: PLACE, photo: k === "leaves" ? null : photo || blank(k) }; };
const cardOf = (k) => {
  const [w, h] = kit.isWide("save") ? [148, 105] : [105, 148]; asked = null; const D = facts(k), pg = ready(LOOKS[k]({ ...kit, cut, tones, px: sharp, screens: per === "a4" && screens }, D, w, h)), a = asked || D.photo && { at: D.photo.at, zoom: D.photo.zoom || 1 }; /* a drawing that is there already doesn't ask for the photo again */ if (!a) return pg;
  if (!pg.photo) { const q = a.cut ? pg.it.find((q) => q.art === a.cut) : pg.it.find((q) => q.art in painted) || pg.it.filter((q) => q.d).sort((p, q) => q.d.length - p.d.length)[0]; if (q) { const [x0, y0, x1, y1] = q.art ? [q.x, q.y, q.x + q.w, q.y + q.h] : K().reach(q.d); pg.photo = { x: x0, y: y0, w: x1 - x0, h: y1 - y0, clip: a.cut ? "" : "circle(50%)" }; } }
  if (pg.photo) Object.assign(pg.photo, { at: a.at, zoom: a.zoom, line: !a.cut }); pg.photos = pg.photo ? [pg.photo] : []; return pg;
};
/* a photo that was cut, or a line that was drawn, is there in the same frame: it doesn't wait for a quiet moment as the other paintings do. What is only painted when it is asked for is left alone */
const ready = (pg) => { for (const q of pg.it) if (q.art) { const id = "a-" + q.art, v = Object.getOwnPropertyDescriptor(painted, q.art)?.value; if (v && !K().pics.has(id)) { const im = new Image(); im.src = screens[q.art] || v; K().pics.set(id, im); } } return pg; };
/* the same card, k times as large, somewhere on a larger sheet */
const onSheet = (pg, card, k, ox, oy) => { for (const q of card.it) pg.it.push({ ...q, ...(q.d ? { d: saveMoved(q.d, k, ox, oy), sw: q.sw && q.sw * k } : { x: q.x * k + ox, y: q.y * k + oy, w: q.w * k, ...(q.t != null ? { z: q.z * k, ...(q.r && { rx: q.rx * k + ox, ry: q.ry * k + oy }) } : { h: q.h * k, ...(q.s && { s: q.s * k }) }) }) }); if (card.photo) pg.photos.push({ ...card.photo, x: card.photo.x * k + ox, y: card.photo.y * k + oy, w: card.photo.w * k, h: card.photo.h * k }); };
const pages = () => { const card = cardOf(look); if (per !== "a4") { card.bleed = 3; return [card]; } const o = saveFour(card.w, card.h), pg = paper(o.W, o.H, { photos: [], card, four: o, upright: card.upright }); o.at.forEach(([x, y]) => onSheet(pg, card, o.k, x, y)); pg.photo = pg.photos[0]; for (const [a, b, x, y] of o.marks) pg.line(a, b, x, y, kit.SOFT, .2); return [pg]; };
/* the same for the small ones beside it: there the photo is a tenth as large */
const small = () => { sharp = 4.2; try { return pages(); } finally { sharp = 300 / 25.4; } };
/* as it would be in another look, or four of them, without choosing it */
const as = (o, f) => { const was = [look, per]; if (o.look) look = o.look; if (o.per) per = o.per; try { return f(); } finally { [look, per] = was; } };

/* ----- it is turned over -----
   Another look is on the back of the card: it is taken off the wall a little and turned over, the way one turns a card in the hand, to the left or to the right as the looks stand beside each other. What is new on it comes the first time it is seen (below), and is simply there after that */
const seen = new Set(), tag = () => `${look}|${look === "leaves" ? "" : photo?.id || "-"}|${kit.isWide("save")}`;
const flip = (el, was, way) => {
  if (calm || !el?.offsetWidth) return; const { sprung, part, hump, carried } = K(), deck = $("#pDeck"), b = deck.getBoundingClientRect(), r = el.getBoundingClientRect(), over = document.createElement("div"), P = Math.round(r.height * 2.6); over.className = "turning"; over.setAttribute("aria-hidden", "true"); was.classList.add("midair"); Object.assign(was.style, { left: f2(r.left - b.left + deck.scrollLeft) + "px", top: f2(r.top - b.top) + "px", width: r.width + "px", height: r.height + "px" }); over.append(was); deck.append(over); el.classList.add("midair");
  const at = (a, t) => `perspective(${P}px) translateY(${f2(-10 * hump(t))}px) rotateY(${a.toFixed(2)}deg) scale(${(1 - .05 * hump(t)).toFixed(4)})`, ms = 760, half = .36;
  carried(was, (t) => { const u = part(t, 0, half); return { transform: at(-way * 90 * u * u * (1.6 - .6 * u), t), opacity: u < 1 ? 1 : 0 }; }, ms, { fill: "both" }).finished.then(() => over.remove(), () => over.remove());
  carried(el, (t) => ({ transform: at(way * 90 * (1 - sprung(part(t, half, 1), .74)), t), opacity: t < half ? 0 : 1 }), ms).finished.then(() => el.classList.remove("midair"), () => 0);
};
/* It comes onto the sheet. Each look has its own way: it says how in LOOKS1, and without one the picture is there a moment later than the words. wait: so long after now, in ms */
const appear = (el, wait = 0, again) => { const t = tag(); if (!el || !again && seen.has(t)) return; seen.add(t); if (calm || !el.offsetWidth) return; if (needs()) return; COME[look](el, wait, again); };
/* the painting of this one thing on the sheet */
const artOf = (el, key) => { const arts = el._pg.it.filter((q) => q.art), kids = K().own(el, "bg").children, i = arts.findIndex(key); return i < 0 ? null : kids[kids.length - arts.length + i]; };
/* f gets how far it is, from 0 to 1, with every frame. off: what is taken away again when it is there, or when the sheet has become another meanwhile */
const running = new Map(); const drawing = (el, ms, wait, f, off) => { running.get(el)?.(); const pg = el._pg, t0 = performance.now() + wait; let raf = 0; const stop = () => { cancelAnimationFrame(raf); running.delete(el); off(); }, go = () => { const t = clamp((performance.now() - t0) / ms, 0, 1); if (t >= 1 || !el.isConnected || el._pg !== pg || calm) return stop(); f(t); raf = requestAnimationFrame(go); }; running.set(el, stop); go(); };
const inOut = (t) => t * t * (3 - 2 * t);
const COME = {
  /* the wreath grows round from its foot, up both sides at once, and winds a little into its place as it does. Then the day stands in it */
  leaves: (el, wait) => {
    const b = K().own(el, "bg"), pg = el._pg, wide = pg.w > pg.h, G = pg.grow || { x: wide ? 48.5 : pg.w / 2, y: wide ? pg.h / 2 : 59.5, from: wide ? 166 : 124, to: 172 }, [x, y] = [G.x / pg.w * 100, G.y / pg.h * 100].map(f2), big = pg.it.filter(isWord).reduce((m, q) => (q.z > (m?.z || 0) ? q : m), null), n = big && K().own(el, "ov").children[pg.it.filter(isWord).indexOf(big)]; if (!b) return;
    /* it only grows and doesn't turn: turning the layer shows its white over the edge of the card, turning the painting makes Chrome draw it coarse */ if (n) n.animate([{ opacity: 0, translate: "0 5px" }, { opacity: 1, translate: "0 0" }], { duration: 700, delay: wait + 620, easing: EASE, fill: "backwards" });
    drawing(el, 1700, wait, (t) => { const v = 1 - (1 - t) ** 2.2, a = v * (G.to + 34), m = `conic-gradient(from ${f2(G.from + 90)}deg at ${x}% ${y}%, #000 ${f2(Math.max(0, a - 34))}deg, transparent ${f2(a)}deg, transparent ${f2(360 - a)}deg, #000 ${f2(Math.min(360, 360 - a + 34))}deg)`; b.style.webkitMaskImage = b.style.maskImage = a >= 180 + 34 ? "" : m; }, () => { b.style.webkitMaskImage = b.style.maskImage = b.style.transformOrigin = ""; });
  },
  /* the photo opens from its middle, like the two halves of a gate, and comes to rest as it does */
  photo: (el, wait) => { const n = artOf(el, (q) => q.art.startsWith("photo-") || q.art.startsWith("ours-")); if (!n) return; n.style.transformBox = "fill-box"; n.style.transformOrigin = "50% 60%"; n.animate([{ clipPath: "inset(0 50% 0 50%)" }, { clipPath: "inset(0 0 0 0)" }], { duration: 1050, delay: wait, easing: "cubic-bezier(.62,.02,.16,1)", fill: "backwards" }); n.animate([{ transform: "scale(1.14)" }, { transform: "none" }], { duration: 1500, delay: wait, easing: "cubic-bezier(.2,.7,.2,1)", fill: "backwards" }); },
  /* The line draws them. It goes to and fro over the two of them, slowly at first so that one sees it is a line, and at the end leaves the picture for the "&" between their names. What is seen of the painting is always what the line has come past so far */
  drawn: (el, wait, again) => {
    const pg = el._pg, P = pg.pen, b = K().own(el, "bg"), q = pg.it.find((q) => q.art in painted), un = K().own(el, "un"); if (!P || !q || !b) { b?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 700, delay: wait, fill: "backwards" }); return; }
    const k = el.offsetWidth / pg.w, F = 1.15, side = P.down ? 1 : -1, end = P.cy - side * (P.R + 4), at = (m, t) => { const q = P.O + side * (P.R - m * P.p); return [(P.cx + q * Math.sin(t)) * k, (P.cy + P.O - q * Math.cos(t)) * k]; }, run = (m, a, b) => Array.from({ length: 25 }, (_, i) => at(m, a + (b - a) * i / 24));
    const all = again ? 1100 : 2600, thread = again ? 0 : .2, v = document.createElement("div"); v.className = "gl"; v.setAttribute("aria-hidden", "true"); v.innerHTML = thread ? K().layer("un", pg, `<path d="${P.d}" fill="none" stroke="#0b4629" stroke-width="${P.w}" pathLength="1" stroke-dasharray="1" stroke-dashoffset="1"/>`) : ""; const line = $("path", v); if (line) { el.insertBefore(v, un); un.style.opacity = 0; un.style.transition = "none"; }
    drawing(el, all, wait, (t) => {
      const u = part1(t, 0, 1 - thread), a = P.n * inOut(u ** 1.2), j = Math.min(P.n - 1, Math.floor(a)), right = side * ((P.n - 1 - j) % 2 ? -1 : 1) > 0, half = Math.acos(clamp(((P.O + side * (P.R - (j + .5) * P.p)) ** 2 + P.O ** 2 - P.R ** 2) / (2 * P.O * (P.O + side * (P.R - (j + .5) * P.p))), -1, 1)), tip = (right ? 1 : -1) * half * (2 * (a - j) - 1);
      if (u < 1) b.style.clipPath = `path("M${[...run(right ? j + 1 : j, -F, tip), ...run(right ? j : j + 1, tip, F), [(P.cx + 3 * P.R) * k, end * k], [(P.cx - 3 * P.R) * k, end * k]].map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join("L")}Z")`; else b.style.clipPath = "";
      if (line) line.style.strokeDashoffset = 1 - inOut(part1(t, 1 - thread, 1));
    }, () => { b.style.clipPath = ""; un.style.opacity = un.style.transition = ""; v.remove(); });
  },
};
const part1 = (t, a, b) => clamp((t - a) / (b - a), 0, 1), isWord = (q) => q.t != null;
const sheetEl = () => K().papers(K().docEl("save"))[0];
/* the pictures of theirs that are printed on a sheet */
const photosOn = (el) => { const arts = el._pg.it.filter((q) => q.art), kids = K().own(el, "bg").children; return arts.map((q, i) => /^(photo|ours|blank)/.test(q.art) && kids[kids.length - arts.length + i]).filter(Boolean); };
/* from: it was let go here, and goes to its place on the card. old: what was there before stays until it lies on it */
const after1 = (from, old = []) => {
  const el = sheetEl(); if (!el || calm) return; if (!from) return appear(el, 60, true); const l = hold(true); if (!l) return; const r = l.at[0].g.getBoundingClientRect(), s = Math.min(.42, 170 / Math.max(r.width, r.height)); seen.add(tag());
  const now = photosOn(el), there = () => { old.forEach((n) => n.remove()); now.forEach((n) => { n.style.opacity = ""; }); }; now.forEach((n, i) => { if (old[i]) n.before(old[i]); n.style.opacity = 0; });
  const go = l.at[0].g.animate([{ transform: `translate(${f2(from.x - r.left - r.width / 2)}px,${f2(from.y - r.top - r.height / 2)}px) scale(${s}) rotate(-3deg)`, borderRadius: "8px" }, { transform: "none", borderRadius: "0" }], { duration: 620, easing: K().softly(.8), fill: "backwards" }); l.at.slice(1).forEach(({ g }) => g.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300, delay: 420, fill: "backwards" })); go.finished.then(() => { there(); settle(); }, () => { there(); settle(); });
};
/* the other look, by its name */
const pick = (k, from) => {
  if (k === look || !LOOKS[k]) return; settle(true); const l = Object.keys(LOOKS), way = l.indexOf(k) > l.indexOf(look) ? 1 : -1, on = here() && !calm, el = on && sheetEl(), was = el && el.cloneNode(true), ring = on && K().ringAt("look"), first = () => !seen.has(tag()); $$("#pDeck > .turning").forEach((e) => e.remove()); land();
  look = k; keep(); const new1 = first(); redraw({ over: true }); if (!on) return; if (ring) K().ringTo("look", ring); const now = sheetEl(); was.querySelectorAll(".phg, .gl").forEach((e) => e.remove()); flip(now, was, way); if (from) return after1(from); if (new1) appear(now, 250);
};
/* four on a sheet, or one: the card is dealt out to its four places while a sheet of A4 comes up under it, and the other way the four of them come together again */
const deal = (was, four) => {
  const el = sheetEl(), deck = $("#pDeck"), b = deck.getBoundingClientRect(), { carried, sprung, part, hump, own, softly } = K(); if (calm || !el || !was) return; const r1 = el.getBoundingClientRect(), pg = four ? el._pg : was._pg0, o = pg.four, sheet = four ? r1 : was.r, k = sheet.width / o.W, over = document.createElement("div"), one = four ? was.r : r1; over.className = "turning"; over.setAttribute("aria-hidden", "true"); deck.append(over);
  const spots = o.at.map(([x, y]) => ({ left: sheet.left + x * k, top: sheet.top + y * k, width: o.w * k })), face = four ? was.e : el.cloneNode(true); face.querySelectorAll(".phg, .gl").forEach((e) => e.remove()); let last = null;
  for (let i = 3; i >= 0; i--) { const c = face.cloneNode(true), a = four ? one : spots[i], z = four ? spots[i] : one; c.classList.add("midair"); Object.assign(c.style, { left: f2(one.left - b.left + deck.scrollLeft) + "px", top: f2(one.top - b.top) + "px", width: one.width + "px", height: one.height + "px", transformOrigin: "0 0", zIndex: 4 - i }); over.append(c); const at = (q, x, y, v) => `translate(${f2(x - one.left)}px,${f2(y - one.top)}px) scale(${v.toFixed(4)})`;
    const go = carried(c, (t) => { const x = sprung(t, .84), y = sprung(part(t, 0, .96), .9), s = sprung(t, .9); return { transform: at(0, a.left + (z.left - a.left) * x, a.top + (z.top - a.top) * y - 14 * hump(t / .5), (a.width + (z.width - a.width) * s) / one.width) }; }, 640, { delay: i * 46, fill: "both" }); if (i === (four ? 3 : 0) || !last) last = go; if (i === 3) last = go; }
  if (four) { el.animate([{ opacity: 0, transform: "translateY(34px) scale(.96)" }, { opacity: 1, offset: .5 }, { opacity: 1, transform: "none" }], { duration: 520, delay: 60, easing: softly(.84), fill: "backwards" }); for (const n of ["bg", "un", "ov"]) own(el, n)?.animate([{ opacity: 0 }, { opacity: 0 }], { duration: 640 + 3 * 46 }); }
  else { const s = was.e; for (const n of ["bg", "un", "ov", "wk"]) own(s, n)?.remove(); s.classList.add("midair"); Object.assign(s.style, { left: f2(sheet.left - b.left + deck.scrollLeft) + "px", top: f2(sheet.top - b.top) + "px", width: sheet.width + "px", height: sheet.height + "px", zIndex: 0 }); over.prepend(s); s.animate([{ opacity: 1 }, { opacity: 0, transform: "translateY(30px) scale(.96)" }], { duration: 340, delay: 60, easing: "ease-in", fill: "both" }); el.animate([{ opacity: 0 }, { opacity: 0 }], { duration: 640 + 3 * 46 }); }
  const end = () => over.remove(); last.finished.then(end, end);
};
const before = () => { const e = here() && !calm && !isPhone() ? sheetEl() : null; if (!e) return null; const c = e.cloneNode(true); c.querySelectorAll(".phg, .gl").forEach((n) => n.remove()); return { e: c, r: e.getBoundingClientRect(), _pg0: e._pg }; };
const setPer = (k) => { if (per === k) return; settle(true); per = k; keep(); };

/* ----- the photo in the hand -----
   It is moved on the card itself: taken hold of and pulled, and brought closer with the wheel or the two buttons. While that goes on the photo itself lies there, whole, in the shape it has on the card. When it is let go the card is made again round it, and if it is a drawing the line draws them again */
let live = null, rest = 0;
const kOf = (R, p = photo) => Math.max(R.w / p.w, R.h / p.h), docNow = () => K().lookAt();
/* where the photo lies in its place at this moment, in mm: how large, how far to the left and up */
const hold = (quick) => {
  if (live) return live; const el = K().papers(docNow())[0], pg = el?._pg; if (!photo || !pg?.photos?.length || look === "leaves") return null; const R = pg.photo, k0 = kOf(R), z = R.zoom, base = z / (photo.zoom || 1), k = k0 * z, x = clamp(R.w / 2 - R.at[0] * photo.w * k, R.w - photo.w * k, 0), y = clamp(R.h / 2 - R.at[1] * photo.h * k, R.h - photo.h * k, 0), px = el.offsetWidth / pg.w;
  live = { el, R, k0, base, k, x, y, px, off: [R.at[0] - photo.at[0], R.at[1] - photo.at[1]], at: pg.photos.map((q) => { const g = document.createElement("div"), i = new Image(); g.className = "gl phl" + (R.line ? " line" : ""); g.setAttribute("aria-hidden", "true"); Object.assign(g.style, { inset: "auto", left: f2(q.x * px) + "px", top: f2(q.y * px) + "px", width: f2(q.w * px) + "px", height: f2(q.h * px) + "px", clipPath: q.clip || "" }); i.src = photo.url; i.draggable = false; i.style.width = photo.w + "px"; g.append(i); el.insertBefore(g, K().own(el, "un")); return { g, i }; }) };
  { const arts = pg.it.filter((q) => q.art), mine = new Set(arts.filter((q) => pg.photos.some((p) => Math.abs(p.x - q.x) + Math.abs(p.y - q.y) + Math.abs(p.w - q.w) < .02))), last = arts.findLastIndex((q) => mine.has(q)), over = R.line ? [] : arts.slice(last - mine.size + 1).filter((q) => !mine.has(q)); if (over.length) { const g = document.createElement("div"); g.className = "gl"; g.setAttribute("aria-hidden", "true"); g.innerHTML = K().layer("bg", pg, over.map(K().picSVG).join("")); el.insertBefore(g, K().own(el, "un")); live.at.push({ g }); } } // what the card has over the photo, such as leaves that hang into it, stays over it
  if (R.line) { el.classList.add("held-line"); if (!calm && !quick) live.at.forEach(({ g }) => g.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 180, easing: "ease-out", fill: "backwards" })); } show(); return live;
};
/* past its edge it comes along less and less, and goes back when it is let go */
const soft1 = (v, a, b) => (v < a ? a - 6 * (1 - Math.exp((v - a) / 14)) : v > b ? b + 6 * (1 - Math.exp((b - v) / 14)) : v);
const show = (loose) => { const { R, k, px, at } = live, x = loose ? soft1(live.x, R.w - photo.w * k, 0) : live.x = clamp(live.x, R.w - photo.w * k, 0), y = loose ? soft1(live.y, R.h - photo.h * k, 0) : live.y = clamp(live.y, R.h - photo.h * k, 0); at.forEach(({ i }) => { if (i) i.style.transform = `translate(${f2(x * px)}px,${f2(y * px)}px) scale(${(k * px).toFixed(5)})`; }); };
/* closer, with one place of the photo staying where it is. mx, my: that place, in mm of the picture */
const nearer = (f, mx = live.R.w / 2, my = live.R.h / 2) => { const least = live.k0 * live.base, k = clamp(live.k * f, least, least * 5); live.x = mx - (mx - live.x) * k / live.k; live.y = my - (my - live.y) * k / live.k; live.k = k; show(); };
const later = (ms = 320) => { clearTimeout(rest); rest = setTimeout(() => settle(), ms); };
/* it stays where it is now, and the card is made anew. now: something else comes, and nothing is waited for */
const settle = (now) => {
  clearTimeout(rest); if (!live) return; const l = live, { R, k, k0, base, at, el, off } = l; if (now && !photo) { live = null; at.forEach(({ g }) => g.remove()); el.classList.remove("held-line"); return; } show(); live = null; photo.zoom = +(k / k0 / base).toFixed(4); photo.at = [(R.w / 2 - l.x) / (photo.w * k) - off[0], (R.h / 2 - l.y) / (photo.h * k) - off[1]].map((v) => +v.toFixed(4)); store();
  if (now) { at.forEach(({ g }) => g.remove()); el.classList.remove("held-line"); return; } redraw(); const el1 = K().papers(docNow())[0], gone = () => at.forEach(({ g }) => g.remove());
  // the photo in the hand is only taken away when the one that is printed is there
  if (R.line) { el.classList.remove("held-line"); if (calm) return gone(); at.forEach(({ g }) => { el1.insertBefore(g, K().own(el1, "un")); g.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 700, easing: "ease-in-out", fill: "both" }).finished.then(() => g.remove(), () => g.remove()); }); return appear(el1, 40, true); }
  const key = el1._pg.it.find((q) => q.art?.startsWith("photo-"))?.art; if (el1 !== at[0].g.parentNode) at.forEach(({ g }) => el1.insertBefore(g, K().own(el1, "un"))); Promise.resolve(key && K().want("a-" + key, true)).then(() => K().wait(60)).then(gone, gone);
};
/* the pointer over the photo, and in which of the four it is when there are four */
const under = (x, y) => { const el = K().papers(docNow())[0], r = el?.getBoundingClientRect(); if (!r?.width || !el._pg.photos) return null; const k = r.width / el._pg.w, X = (x - r.left) / k, Y = (y - r.top) / k, q = el._pg.photos.find((q) => X > q.x && X < q.x + q.w && Y > q.y && Y < q.y + q.h); return q ? { x: X - q.x, y: Y - q.y, k } : null; };
/* what lies over the photo on the card that hangs there: before there is one, the place to press. After that two buttons, at its foot */
const grips = (d) => {
  const el = d && K().papers(d)[0]; if (!el) return; const pg = el._pg, R = pg.photo, px = el.offsetWidth / pg.w, all = $$(":scope > .phg", el), empty = needs(), hand = isPhone() ? "Tap" : "Click"; if (look === "leaves" || !R || !px || empty && !known || !empty && isPhone() !== K().zoomed()) { all.forEach((e) => e.remove()); return; }
  const l = pg.photos.slice(0, empty ? 1 : 9); while (all.length > l.length) all.pop().remove(); l.forEach((q, i) => {
    let g = all[i]; if (!g) { g = document.createElement("div"); g.className = "phg"; el.append(g); } Object.assign(g.style, { left: f2(q.x * px) + "px", top: f2(q.y * px) + "px", width: f2(q.w * px) + "px", height: f2(q.h * px) + "px" }); g.classList.toggle("none", empty); g.classList.toggle("round", !!q.clip);
    setHTML(g, empty ? `<button type="button" class="phx" data-act="photo" tabindex="-1" aria-hidden="true"><span><i>${PIC}</i><b>Choose a photo</b><em>${isPhone() ? STAYS() : "or drop one here"}</em></span></button>` : i ? "" : `<div class="phb" role="group" aria-label="How close the photo is"><button type="button" data-act="photofar" aria-label="Further away" tabindex="-1">${ico("minus")}</button><button type="button" data-act="photonear" aria-label="Closer" tabindex="-1">${ico("plus")}</button></div>`);
  });
};
const PIC = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.2" y="4.6" width="17.6" height="14.8" rx="2.4"/><circle cx="8.7" cy="9.8" r="1.7"/><path d="m3.6 16.6 4.6-3.9 3.5 2.9 3.6-3.8 5.2 4.6"/></svg>`;
/* a step with one of the two buttons or with a key goes there in a quarter of a second */
const step = (f) => { const l = hold(); if (!l) return; clearTimeout(rest); if (calm) { nearer(f); return later(200); } const to = clamp((l.to || l.k) * f, l.k0 * l.base, l.k0 * l.base * 5), t0 = performance.now(), from = l.k; l.to = to; const go = (t) => { if (live !== l || l.to !== to) return; const v = Math.min(1, (t - t0) / 260), e = 1 - (1 - v) ** 3; nearer((from + (to - from) * e) / l.k); if (v < 1) requestAnimationFrame(go); else { l.to = 0; later(260); } }; requestAnimationFrame(go); };
const nudge = (dx, dy) => { const l = hold(); if (!l) return false; l.x -= dx; l.y -= dy; show(); later(420); return true; };
/* box: the wall, or the glass a closer look has on a phone */
const wire = (box) => {
  let at = null, moved = false, two = null; const down = new Map(), mayMove = (e) => here() && photo && look !== "leaves" && !e.target.closest?.("button, input") && (box.id === "pZoom" ? isPhone() && K().zoomed() : !isPhone() && !K().zoomed()) && e.target.closest?.(".doc.cur") && under(e.clientX, e.clientY);
  // two fingers on the photo bring the photo closer, and not the paper
  const mid = () => { const [a, b] = [...down.values()], r = live.at[0].g.getBoundingClientRect(); return { d: Math.max(20, Math.hypot(a.x - b.x, a.y - b.y)), x: ((a.x + b.x) / 2 - r.left) / live.px, y: ((a.y + b.y) / 2 - r.top) / live.px }; }; for (const t of ["touchstart", "touchmove"]) box.addEventListener(t, (e) => { if (e.touches.length > 1 && down.size > 1) { e.stopImmediatePropagation(); if (e.cancelable) e.preventDefault(); } }, { capture: true, passive: false });
  box.addEventListener("pointerdown", (e) => { if (down.size) { if (e.pointerType === "touch" && down.size === 1 && mayMove(e) && (live || hold())) { down.set(e.pointerId, { x: e.clientX, y: e.clientY }); at = null; moved = true; clearTimeout(rest); live.to = 0; two = { ...mid(), k: live.k, X: live.x, Y: live.y }; box.setPointerCapture(e.pointerId); } return; } moved = false; if (e.button || !mayMove(e)) return; down.set(e.pointerId, { x: e.clientX, y: e.clientY }); at = { x: e.clientX, y: e.clientY, id: e.pointerId }; });
  box.addEventListener("pointermove", (e) => {
    if (down.has(e.pointerId)) down.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (two && live && down.size === 2) { const m = mid(), l = live, least = l.k0 * l.base, k = clamp(two.k * m.d / two.d, least, least * 5); l.x = m.x - (two.x - two.X) * k / two.k; l.y = m.y - (two.y - two.Y) * k / two.k; l.k = k; return show(true); }
    if (!at || e.pointerId !== at.id) return; const dx = e.clientX - at.x, dy = e.clientY - at.y; if (!moved) { if (Math.hypot(dx, dy) < 4) return; if (e.pointerType === "mouse" && !(e.buttons & 1)) { at = null; return; } const l = hold(); if (!l) { at = null; return; } moved = true; clearTimeout(rest); l.to = 0; at.x0 = l.x; at.y0 = l.y; box.setPointerCapture(e.pointerId); docNow().classList.add("carries"); }
    live.x = at.x0 + dx / live.px; live.y = at.y0 + dy / live.px; show(true);
  });
  const up = (e) => { down.delete(e?.pointerId); if (two) { if (down.size) return; two = null; if (live) { show(); later(60); } return; } if (!at) return; at = null; if (!moved) return; docNow().classList.remove("carries"); if (!live) return; const l = live, { R, k } = l, past = l.x > .2 || l.y > .2 || l.x < R.w - photo.w * k - .2 || l.y < R.h - photo.h * k - .2; if (past && !calm) l.at.forEach(({ i }) => { if (i) i.style.transition = "transform 260ms cubic-bezier(.23,1,.32,1)"; }); show(); later(past ? 280 : 30); };
  box.addEventListener("pointerup", up); box.addEventListener("pointercancel", up); box.addEventListener("click", (e) => { if (!moved) return; moved = false; e.stopImmediatePropagation(); e.preventDefault(); }, true);
  if (box.id === "pDeck") box.addEventListener("wheel", (e) => { if (e.ctrlKey && isPhone() || !mayMove(e)) return; const u = under(e.clientX, e.clientY); if (!u || !hold()) return; e.preventDefault(); live.to = 0; nearer(Math.exp(-clamp(e.deltaY * (e.deltaMode ? 24 : 1), -120, 120) * .0022), u.x, u.y); later(); }, { passive: false });
};
/* a picture is pulled over the page: the card says that it can be let go there, and wherever it is let go it doesn't open instead of all this */
let over = 0; const carries = (e) => [...e.dataTransfer?.types || []].includes("Files"), dropOn = (on) => { clearTimeout(over); const el = here() && sheetEl(); if (el && el.classList.contains("takes") !== on) el.classList.toggle("takes", on); if (on) over = setTimeout(() => dropOn(false), 420); };
document.addEventListener("dragover", (e) => { if (!here() || !carries(e)) return; e.preventDefault(); e.dataTransfer.dropEffect = "copy"; dropOn(true); });
document.addEventListener("drop", (e) => { if (!here() || !carries(e)) return; e.preventDefault(); dropOn(false); const f = [...e.dataTransfer.files].find((f) => /^image\//.test(f.type)) || e.dataTransfer.files[0], r = sheetEl()?.getBoundingClientRect(), on = r && e.clientX > r.left && e.clientX < r.right && e.clientY > r.top && e.clientY < r.bottom; choose(f, on && !isPhone() ? { x: e.clientX, y: e.clientY } : null); });

/* ----- what is said beside it ----- */
const STAYS = () => `It stays on this ${isPhone() ? "phone" : "computer"}.`;
const photoHTML = () => (look === "leaves" || !photo ? "" : `<div class="phs"><p>Drag it on the card, scroll to come closer.</p><p>${STAYS()}</p><p class="fl"><button class="link" data-act="photo">Another photo</button><button class="link" data-act="nophoto">Take it out</button></p></div>`);
const tips = () => (needs() ? [STAYS()] : !DAY1?.day ? ["The card needs its date."] : [per === "a4" ? "Print on thick card, cut along the marks." : `<span class="lo">The picture is for WhatsApp. </span>The PDF has 3 mm all round for a print shop to trim.`]).map((t) => `<p>${t}</p>`).join("");
const aria = () => needs() ? "Enter chooses a photo" : look === "leaves" || !photo ? "Enter looks closer" : "Arrow keys move the photo, plus and minus bring it closer or further away, Enter looks closer";
/* on a phone, in the line over the card */
const onPhone = () => needs() ? `<span class="gl-n">&nbsp;</span>` : look === "leaves" ? `<span></span><button class="link" data-act="closer">Look closer</button>` : `<button class="link" data-act="photo">Another photo</button><button class="link" data-act="nophoto">Take it out</button><button class="link" data-act="closer">Move the photo</button>`;
const hint = () => isPhone() && look !== "leaves" && photo ? "Drag the photo, two fingers bring it closer" : "";
const first = () => saveFirst(D.S.day, S.tables, COUPLE);

return { pages, small, take, as, wire, grips, flip, appear, deal, before, pick, setPer, ask, takeOut, step, nudge, needs, photoHTML, tips, first, saveNow: () => settle(true), LOOKS: Object.keys(LOOKS).map((k) => [k, NAMES[k]]), on: () => S.doc === "save", text: () => saveWords(facts("leaves")), day: () => !!DAY1?.day, has: () => !!photo,
  key: () => { mine(); const { names, line, day, place } = facts("leaves"); return [look, per, kit.isWide("save"), names, line, day?.words, place, look !== "leaves" && (photo ? [photo.id, photo.at, photo.zoom] : dressed)].join("|"); }, PIC, aria, onPhone, hint, get look() { return look; }, get per() { return per; },
  doc: { name: "Save the date", tab: "Save the date", say: "The first card out the door. The invitation follows.", file: "save-the-date", on: "on the card" } };
};
