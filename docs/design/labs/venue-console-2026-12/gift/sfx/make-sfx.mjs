// Makes the gift's small sound set from the source pack: trims each chosen sound to its audible part, levels it,
// fades the tail and writes an mp3 beside a manifest. Usage: node make-sfx.mjs <pack FREE SFXs dir> <out dir>
import fs from 'node:fs'; import path from 'node:path'; import { execFileSync } from 'node:child_process';

// Reads a WAV file (16, 24 or 32 bit, or float) into two channels.
function read(f) {
  const b = fs.readFileSync(f); let o = 12, fmt = null, data = null;
  while (o + 8 <= b.length) { const id = b.toString('ascii', o, o + 4), sz = b.readUInt32LE(o + 4); if (id === 'fmt ') fmt = { tag: b.readUInt16LE(o + 8), ch: b.readUInt16LE(o + 10), sr: b.readUInt32LE(o + 12), bits: b.readUInt16LE(o + 22) }; if (id === 'data') { data = { o: o + 8, sz: Math.min(sz, b.length - o - 8) }; break; } o += 8 + sz + (sz & 1); }
  const bps = fmt.bits / 8, n = Math.floor(data.sz / (bps * fmt.ch));
  const rd = (p) => fmt.tag === 3 ? (fmt.bits === 32 ? b.readFloatLE(p) : b.readDoubleLE(p)) : fmt.bits === 16 ? b.readInt16LE(p) / 32768 : fmt.bits === 24 ? b.readIntLE(p, 3) / 8388608 : b.readInt32LE(p) / 2147483648;
  const L = new Float32Array(n), R = new Float32Array(n);
  for (let i = 0; i < n; i++) { const p = data.o + i * fmt.ch * bps; L[i] = rd(p); R[i] = fmt.ch > 1 ? rd(p + bps) : L[i]; }
  return { sr: fmt.sr, L, R, n };
}
const [SRC, OUT] = process.argv.slice(2); fs.mkdirSync(OUT, { recursive: true });
// cue, source file, what it is for, playback gain (0 to 1), longest length kept in seconds
const SET = [
  ['key',     'V4/Magnetic, Button (10).wav',                      'one typed character', 0.30, 0.06],
  ['press',   'V4/Button, Cursor, Select  (5).wav',                'a button pressed', 0.45, 0.30],
  ['confirm', 'V4/Button, Cursor, Select  (4).wav',                'the main action taken: a plan made, marked done', 0.45, 0.70],
  ['copy',    'V5/Select, Gratonal, Gleam_3.wav',                  'something copied; a square landing on the shelf', 0.50, 0.30],
  ['seal',    'V5/Deep, Mini, Whoosh 14.wav',                      'the seal pressed on, or coming to rest', 0.60, 0.62],
  ['fly',     'V4/Deep, Mini, Whoosh (7).wav',                     'the square flying to the shelf', 0.55, 0.60],
  ['open',    'V5/Slice, Cutt, Whoosh_2.wav',                      'the envelope flap turning back', 0.40, 0.70],
  ['rise',    'V4/Deep, Mini, Whoosh (8).wav',                     'the card rising out of the envelope', 0.60, 1.05],
  ['turn',    'V4/Deep, Mini, Whoosh (11).wav',                    'the card turned over', 0.60, 0.90],
  ['start',   'V4/Granular Shine (45).wav',                        'the card becoming the start page', 0.50, 2.00],
];
const manifest = { note: 'Made by the lab from the source pack; see README.md here.', cues: {} };
for (const [cue, file, use, gain, maxLen] of SET) {
  const f = path.join(SRC, file); const { sr, L, R, n } = read(f);
  let peak = 0; for (let i = 0; i < n; i++) { const a = Math.max(Math.abs(L[i]), Math.abs(R[i])); if (a > peak) peak = a; }
  const th = peak * 0.03; let a = 0, z = n - 1;
  while (a < n && Math.max(Math.abs(L[a]), Math.abs(R[a])) < th) a++;
  while (z > a && Math.max(Math.abs(L[z]), Math.abs(R[z])) < th * 0.5) z--;
  const start = Math.max(0, a / sr - 0.004), end = Math.min(n / sr, Math.min(z / sr + 0.08, start + maxLen));
  const len = end - start, fade = Math.min(0.12, len * 0.35), vol = (0.7 / peak);   // peaks at about -3 dB
  const out = path.join(OUT, cue + '.mp3');
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', start.toFixed(4), '-t', len.toFixed(4), '-i', f,
    '-af', `volume=${vol.toFixed(4)},afade=t=in:st=0:d=0.002,afade=t=out:st=${(len - fade).toFixed(4)}:d=${fade.toFixed(4)}`,
    '-ar', '44100', '-ac', '2', '-codec:a', 'libmp3lame', '-b:a', '160k', '-map_metadata', '-1', '-write_xing', '1', out]);
  manifest.cues[cue] = { file: cue + '.mp3', use, gain, seconds: +len.toFixed(2), source: file.replace(/ +/g, ' ') };
  console.log(cue.padEnd(8), (len.toFixed(2) + 's').padEnd(6), (fs.statSync(out).size / 1024).toFixed(1).padStart(6) + ' KB', ' from', file);
}
fs.writeFileSync(path.join(OUT, 'cues.json'), JSON.stringify(manifest, null, 2) + '\n');
