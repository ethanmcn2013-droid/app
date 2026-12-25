/* ===== a real PDF, made here =====
   Begun in the Money and Seating demos. Every line of words is a picture of itself in one colour, at 600 dots to the inch: as sharp as a printer can print,
   and the reader needs no font for it, also not for Chinese or Arabic. Under it lies the same text, unseen, so a name can be searched for and copied.
   What is drawn stays drawn: a line is a line, at any size.
     inkBits(rgba, w, h)        what is drawn on a canvas, as dots in one colour: eight to a byte, and every row starts a new one
     makePdf(pages, title)      pages: [{ mm: [210, 297], words, lines, paths, at }], in millimetres.  Gives the file as bytes
                                words: [{ t, x, y, z, w, ink, dots: { x, y, w, h, across, down, bits } }]   lines: [{ x, y, to, ink, h }]
                                paths: [{ d, width, tone, fill }], M L C Z only, in a measure of their own: at = { x, y, k } says where they start and how large one of theirs is
   No page is needed for either of them, so a check can make one. */
const { inkBits, makePdf } = (() => {
const INK = { black: [28, 23, 67], grey: [87, 81, 138], hair: [211, 206, 245] }; // the ink of the sheet on the screen (INKS in print.js)
const inkBits = (d, w, h) => { const row = (w + 7) >> 3, out = new Uint8Array(row * h); for (let y = 0, i = 3; y < h; y++) for (let x = 0; x < w; x++, i += 4) if (d[i] > 127) out[y * row + (x >> 3)] |= 128 >> (x & 7); return out; };
const deflate = async (bytes) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new CompressionStream("deflate"))).arrayBuffer());
/* a drawing is a million letters long, so this is the plain way and not the short one */
const ascii = (s) => { const b = new Uint8Array(s.length); for (let i = 0; i < b.length; i++) b[i] = s.charCodeAt(i); return b; }, n2 = (v, d = 3) => String(+v.toFixed(d)), hex4 = (n) => n.toString(16).toUpperCase().padStart(4, "0"), utf16 = (s) => Array.from({ length: s.length }, (_, i) => hex4(s.charCodeAt(i))).join(""), RIGHT = /[\u0590-\u08ff\ufb1d-\ufdff\ufe70-\ufefc]/, UNIT = 72 / 25.4;
const inkOf = (k) => (INK[k] || INK.black).map((v) => n2(v / 255)).join(" "), WAY = { M: " m\n", L: " l\n", C: " c\n" }, drawnAs = (d) => d.replace(/([MLCZ])([^MLCZ]*)/g, (_, k, v) => (k === "Z" ? "h\n" : v.trim() + WAY[k]));
/* a font with no letters in it, for the text nobody sees */
const BLANK = "AAEAAAAKAIAAAwAgT1MvMkXIQ7AAAAEoAAAAYGNtYXAADABzAAABkAAAADRnbHlmAAAAAAAAAcwAAAABaGVhZF8WQOAAAACsAAAANmhoZWEDhgDKAAAA5AAAACRobXR4AfQAAAAAAYgAAAAGbG9jYQAAAAAAAAHEAAAABm1heHAAAwACAAABCAAAACBuYW1lK08x0wAAAdAAAABycG9zdAADAAAAAAJEAAAAIAABAAAAAQAA+iUtvl8PPPUAAwPoAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAwACAAAAAAAAAAEAAAOE/tQAAAH0AAAAAAAAAAEAAAAAAAAAAAAAAAAAAAABAAEAAAACAAAAAAAAAAAAAgAAAAAAAAAAAAAAAAAAAAAAAwH0AZAABQAEAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAPz8/PwAAACAAIAOE/tQAAAOEASwAAAAAAAAAAAAAAAAAAAAgAAAB9AAAAAAAAAAAAAIAAAADAAAAFAADAAEAAAAUAAQAIAAAAAQABAABAAAAIP//AAAAIP///+EAAQAAAAAAAAAAAAAAAAAAAAAAAAAGAE4AAQAAAAAAAQAFAAAAAQAAAAAAAgAHAAUAAQAAAAAABgAFAAAAAwABBAkAAQAKAAwAAwABBAkAAgAOABYAAwABBAkABgAKAAxCbGFua1JlZ3VsYXIAQgBsAGEAbgBrAFIAZQBnAHUAbABhAHIAAAADAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA";
const makePdf = async (pages, title) => {
  /* the page stays alive while a long drawing is written down */
  let since = performance.now(); const breathe = async () => { if (performance.now() - since > 24) { await new Promise((ok) => setTimeout(ok, 0)); since = performance.now(); } };
  const out = [], at = []; let pos = 0; const add = (b) => { if (typeof b === "string") b = ascii(b); out.push(b); pos += b.length; };
  const obj = (n, dict, data) => { at[n] = pos; add(`${n} 0 obj\n`); if (data === undefined) add(`${dict}\nendobj\n`); else { if (typeof data === "string") data = ascii(data); add(`<< ${dict} /Length ${data.length} >>\nstream\n`); add(data); add("\nendstream\nendobj\n"); } };
  add("%PDF-1.7\n%\xE2\xE3\xCF\xD3\n");
  const ids = new Map(), idOf = (ch) => { let i = ids.get(ch); if (!i) ids.set(ch, i = ids.size + 1); return i; }; let next = 10; const kids = []; // every different letter gets a number of its own
  for (const p of pages) {
    const w = p.mm[0] * UNIT, h = p.mm[1] * UNIT, me = next++, text = next++, pics = [], tones = new Set(); let c = "";
    if (p.paths?.length) {
      const k = p.at.k * UNIT; c += `q ${n2(k, 6)} 0 0 ${n2(-k, 6)} ${n2(p.at.x * UNIT)} ${n2(h - p.at.y * UNIT)} cm ${inkOf("black")} rg ${inkOf("black")} RG\n`;
      for (const l of p.paths) { await breathe(); const t = Math.round(l.tone * 100); tones.add(t); c += `/T${t} gs ${l.fill ? "" : n2(Math.max(l.width, .06 / p.at.k)) + " w\n"}${drawnAs(l.d)}${l.fill ? "f" : "S"}\n`; } c += "Q\n";
    }
    for (const l of p.lines || []) c += `q ${inkOf(l.ink)} rg ${n2(l.x * UNIT)} ${n2(h - (l.y + l.h) * UNIT)} ${n2((l.to - l.x) * UNIT)} ${n2(l.h * UNIT)} re f Q\n`;
    for (const q of p.words) { const b = q.dots; if (!b) continue; const n = next++; pics.push(n); obj(n, `/Type /XObject /Subtype /Image /Width ${b.across} /Height ${b.down} /ImageMask true /BitsPerComponent 1 /Decode [1 0] /Filter /FlateDecode`, await deflate(b.bits)); c += `q ${inkOf(q.ink)} rg ${n2(b.w * UNIT)} 0 0 ${n2(b.h * UNIT)} ${n2(b.x * UNIT)} ${n2(h - (b.y + b.h) * UNIT)} cm /W${n} Do Q\n`; }
    c += "BT 3 Tr\n";
    for (const q of p.words) { let l = [...q.t]; if (!q.t.trim() || !(q.w > 0)) continue; if (RIGHT.test(q.t)) l = l.reverse(); c += `/F ${n2(q.z * UNIT)} Tf ${n2(200 * q.w / (l.length * q.z))} Tz 1 0 0 1 ${n2(q.x * UNIT)} ${n2(h - q.y * UNIT)} Tm <${l.map(idOf).map(hex4).join("")}> Tj\n`; } // every letter is half as wide as it is high, and Tz stretches the line to where it stands
    obj(text, "/Filter /FlateDecode", await deflate(ascii(c + "ET"))); obj(me, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${n2(w)} ${n2(h)}] /Resources << /XObject << ${pics.map((n) => `/W${n} ${n} 0 R`).join(" ")} >> /ExtGState << ${[...tones].map((t) => `/T${t} << /ca ${t / 100} /CA ${t / 100} >>`).join(" ")} >> /Font << /F 4 0 R >> >> /Contents ${text} 0 R >>`); kids.push(me);
  }
  const letters = [...ids.keys()], sets = []; for (let i = 0; i < letters.length; i += 100) sets.push(letters.slice(i, i + 100).map((ch, j) => `<${hex4(i + j + 1)}> <${utf16(ch)}>`)); const blank = Uint8Array.from(atob(BLANK), (c) => c.charCodeAt(0));
  obj(1, "<< /Type /Catalog /Pages 2 0 R /Lang (en-IE) /ViewerPreferences << /DisplayDocTitle true /PrintScaling /None >> >>"); obj(2, `<< /Type /Pages /Count ${kids.length} /Kids [${kids.map((n) => n + " 0 R").join(" ")}] >>`); obj(3, `<< /Title <FEFF${utf16(title)}> /Creator (Signal Studio) /Producer (Signal Studio) >>`);
  obj(4, "<< /Type /Font /Subtype /Type0 /BaseFont /Blank /Encoding /Identity-H /DescendantFonts [5 0 R] /ToUnicode 9 0 R >>"); obj(5, "<< /Type /Font /Subtype /CIDFontType2 /BaseFont /Blank /CIDSystemInfo << /Registry (Adobe) /Ordering (Identity) /Supplement 0 >> /FontDescriptor 6 0 R /CIDToGIDMap 8 0 R /DW 500 >>");
  obj(6, "<< /Type /FontDescriptor /FontName /Blank /Flags 4 /FontBBox [0 -300 1000 900] /ItalicAngle 0 /Ascent 900 /Descent -300 /CapHeight 650 /StemV 80 /FontFile2 7 0 R >>"); obj(7, `/Length1 ${blank.length}`, blank); obj(8, "", Uint8Array.from({ length: 2 * letters.length + 2 }, (_, i) => i % 2));
  obj(9, "", `/CIDInit /ProcSet findresource begin\n12 dict begin\nbegincmap\n/CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def\n/CMapName /Adobe-Identity-UCS def\n/CMapType 2 def\n1 begincodespacerange\n<0000> <FFFF>\nendcodespacerange\n${sets.map((s) => `${s.length} beginbfchar\n${s.join("\n")}\nendbfchar\n`).join("")}endcmap\nCMapName currentdict /CMap defineresource pop\nend\nend`);
  const start = pos; add(`xref\n0 ${next}\n0000000000 65535 f \n${Array.from({ length: next - 1 }, (_, i) => String(at[i + 1]).padStart(10, "0") + " 00000 n \n").join("")}trailer\n<< /Size ${next} /Root 1 0 R /Info 3 0 R >>\nstartxref\n${start}\n%%EOF\n`);
  const file = new Uint8Array(pos); let n = 0; for (const b of out) { file.set(b, n); n += b.length; } return file;
};
return { inkBits, makePdf };
})();
