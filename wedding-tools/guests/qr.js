/* ===== the square code for the phone =====
   qr(text) gives { n, dark(x, y) }: the code, n squares wide, without the white around it. Plain bytes, the lowest correction, the smallest version that fits: it is read from a screen, nothing is torn off.
   codeSvg(text, px) the same as a picture, at most px wide with its white margin of four squares, every square a whole number of pixels, or null when the text is too long for a screen. */
const { qr, codeSvg } = (() => {
  const ECC = [7, 10, 15, 20, 26, 18, 20, 24, 30, 18, 20, 24, 26, 30, 22, 24, 28, 30, 28, 28, 28, 28, 30, 30, 26], BLOCKS = [1, 1, 1, 1, 1, 2, 2, 2, 2, 4, 4, 4, 4, 4, 6, 6, 6, 6, 7, 8, 8, 9, 9, 10, 12];
  const raw = (v) => { let r = (16 * v + 128) * v + 64; if (v > 1) { const n = Math.floor(v / 7) + 2; r -= (25 * n - 10) * n - 55; if (v > 6) r -= 36; } return r; };
  const room = (v) => Math.floor(raw(v) / 8) - ECC[v - 1] * BLOCKS[v - 1];
  /* sums in the field the correction is made in */
  const times = (a, b) => { let z = 0; for (let i = 7; i >= 0; i--) { z = (z << 1) ^ ((z >>> 7) * 0x11d); z ^= ((b >>> i) & 1) * a; } return z; };
  const maker = (n) => { const r = Array(n).fill(0); r[n - 1] = 1; let root = 1; for (let i = 0; i < n; i++) { for (let j = 0; j < n; j++) { r[j] = times(r[j], root); if (j + 1 < n) r[j] ^= r[j + 1]; } root = times(root, 2); } return r; };
  const rest = (data, m) => { const r = m.map(() => 0); for (const b of data) { const f = b ^ r.shift(); r.push(0); m.forEach((c, i) => { r[i] ^= times(c, f); }); } return r; };
  const words = (bytes, v) => {
    const bits = [], put = (x, n) => { for (let i = n - 1; i >= 0; i--) bits.push((x >>> i) & 1); }, most = room(v) * 8;
    put(4, 4); put(bytes.length, v < 10 ? 8 : 16); for (const b of bytes) put(b, 8); put(0, Math.min(4, most - bits.length)); put(0, (8 - bits.length % 8) % 8); for (let p = 0xec; bits.length < most; p ^= 0xec ^ 0x11) put(p, 8);
    const data = []; for (let i = 0; i < bits.length; i += 8) data.push(bits.slice(i, i + 8).reduce((a, b) => a << 1 | b, 0));
    const blocks = BLOCKS[v - 1], e = ECC[v - 1], all = Math.floor(raw(v) / 8), short = blocks - all % blocks, len = Math.floor(all / blocks) - e, m = maker(e), D = [], E = []; let k = 0;
    for (let i = 0; i < blocks; i++) { const d = data.slice(k, k + len + (i < short ? 0 : 1)); k += d.length; D.push(d); E.push(rest(d, m)); }
    const out = []; for (let i = 0; i <= len; i++) for (const d of D) if (i < d.length) out.push(d[i]); for (let i = 0; i < e; i++) for (const c of E) out.push(c[i]); return out;
  };
  const MASK = [(x, y) => (x + y) % 2, (x, y) => y % 2, (x) => x % 3, (x, y) => (x + y) % 3, (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2, (x, y) => x * y % 2 + x * y % 3, (x, y) => (x * y % 2 + x * y % 3) % 2, (x, y) => ((x + y) % 2 + x * y % 3) % 2];
  /* how hard it is to read: long runs, blocks of four, what looks like a corner, too much of one of the two. The mask with the least of it is taken */
  const hard = (g, n) => {
    let s = 0, dark = 0; const corner = [1, 0, 1, 1, 1, 0, 1], is = (at, i) => corner.every((c, k) => (at(i + k) ? 1 : 0) === c);
    for (let a = 0; a < n; a++) for (const at of [(i) => i >= 0 && i < n && g[a][i], (i) => i >= 0 && i < n && g[i][a]]) {
      for (let i = 0, run = 0, was = null; i <= n; i++) { const now = i < n ? !!at(i) : null; if (now === was) run++; else { if (run > 4) s += run - 2; run = 1; was = now; } }
      for (let i = 0; i + 7 <= n; i++) if (is(at, i)) { if ([1, 2, 3, 4].every((k) => !at(i - k))) s += 40; if ([7, 8, 9, 10].every((k) => !at(i + k))) s += 40; }
    }
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { if (g[y][x]) dark++; if (x + 1 < n && y + 1 < n && !g[y][x] === !g[y][x + 1] && !g[y][x] === !g[y + 1][x] && !g[y][x] === !g[y + 1][x + 1]) s += 3; }
    return s + 10 * Math.max(0, Math.ceil(Math.abs(dark * 20 - n * n * 10) / (n * n)) - 1);
  };
  const qr = (text) => {
    const bytes = [...new TextEncoder().encode(text)]; let v = 1; while (v <= 25 && 4 + (v < 10 ? 8 : 16) + bytes.length * 8 > room(v) * 8) v++; if (v > 25) return null;
    const n = v * 4 + 17, g = Array.from({ length: n }, () => Array(n).fill(false)), own = Array.from({ length: n }, () => Array(n).fill(false)), set = (x, y, d) => { if (x >= 0 && y >= 0 && x < n && y < n) { g[y][x] = !!d; own[y][x] = true; } };
    for (let i = 0; i < n; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
    for (const [cx, cy] of [[3, 3], [n - 4, 3], [3, n - 4]]) for (let y = -4; y < 5; y++) for (let x = -4; x < 5; x++) { const d = Math.max(Math.abs(x), Math.abs(y)); set(cx + x, cy + y, d !== 2 && d !== 4); }
    const m = v < 2 ? 0 : Math.floor(v / 7) + 2, step = v < 2 ? 0 : Math.ceil((v * 4 + 4) / (m * 2 - 2)) * 2, A = v < 2 ? [] : [6]; for (let p = n - 7; A.length < m; p -= step) A.splice(1, 0, p);
    A.forEach((cx, i) => A.forEach((cy, j) => { if (!(i === 0 && j === 0 || i === 0 && j === m - 1 || i === m - 1 && j === 0)) for (let y = -2; y < 3; y++) for (let x = -2; x < 3; x++) set(cx + x, cy + y, Math.max(Math.abs(x), Math.abs(y)) !== 1); }));
    const form = (mask) => {
      let r = 8 | mask; const d = r; for (let i = 0; i < 10; i++) r = (r << 1) ^ ((r >>> 9) * 0x537); const b = ((d << 10) | r) ^ 0x5412, bit = (i) => (b >>> i) & 1;
      for (let i = 0; i < 6; i++) set(8, i, bit(i)); set(8, 7, bit(6)); set(8, 8, bit(7)); set(7, 8, bit(8)); for (let i = 9; i < 15; i++) set(14 - i, 8, bit(i));
      for (let i = 0; i < 8; i++) set(n - 1 - i, 8, bit(i)); for (let i = 8; i < 15; i++) set(8, n - 15 + i, bit(i)); set(8, n - 8, 1);
    }; form(0);
    if (v > 6) { let r = v; for (let i = 0; i < 12; i++) r = (r << 1) ^ ((r >>> 11) * 0x1f25); const b = (v << 12) | r; for (let i = 0; i < 18; i++) { const a = n - 11 + i % 3, c = Math.floor(i / 3); set(a, c, (b >>> i) & 1); set(c, a, (b >>> i) & 1); } }
    const w = words(bytes, v); let i = 0;
    for (let right = n - 1; right > 0; right -= 2) { if (right === 6) right = 5; for (let k = 0; k < n; k++) for (let j = 0; j < 2; j++) { const x = right - j, y = ((right + 1) & 2) === 0 ? n - 1 - k : k; if (!own[y][x] && i < w.length * 8) { g[y][x] = !!((w[i >>> 3] >>> (7 - (i & 7))) & 1); i++; } } }
    const turn = (mask) => { for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (!own[y][x] && MASK[mask](x, y) === 0) g[y][x] = !g[y][x]; };
    let best = 0, least = Infinity; for (let k = 0; k < 8; k++) { turn(k); form(k); const h = hard(g, n); if (h < least) { least = h; best = k; } turn(k); } turn(best); form(best);
    return { n, v, dark: (x, y) => g[y][x] };
  };
  const codeSvg = (text, px, label = "") => {
    const q = qr(text); if (!q) return null; const all = q.n + 8; if (px / all < 2) return null; let d = "";
    for (let y = 0; y < q.n; y++) for (let x = 0; x < q.n; x++) if (q.dark(x, y)) { let w = 1; while (x + w < q.n && q.dark(x + w, y)) w++; d += `M${x + 4} ${y + 4}h${w}v1h-${w}z`; x += w - 1; }
    return `<svg class="code" width="${px}" height="${px}" viewBox="0 0 ${all} ${all}" shape-rendering="crispEdges" role="img" aria-label="${esc(label)}"><rect width="${all}" height="${all}" fill="#fff"/><path d="${d}" fill="#000"/></svg>`;
  };
  return { qr, codeSvg };
})();
