// Makes the gift's small sound set from the source pack: cuts each chosen sound to its audible part, levels it,
// fades the tail and writes an mp3 beside a manifest. Usage: node make-sfx.mjs <pack root dir> <out dir>
// The pack root is the folder holding Button, Foley, Impact & Hit, Transform, Transition and Type & Keyboard.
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
const TYPE = 'Type & Keyboard/Type/3/4 type & delete Audio Extracted.wav';
// cue, source file, what it is for, playback gain (0 to 1), longest length kept in seconds, start offset in seconds.
// The family: short, soft and tonal; no sound longer than the motion it sits under.
const SET = [
  ['key1',    TYPE, 'one typed character (four takes, played in turn)', 0.22, 0.045, 0.004],
  ['key2',    TYPE, 'one typed character', 0.22, 0.045, 0.054],
  ['key3',    TYPE, 'one typed character', 0.22, 0.045, 0.120],
  ['key4',    TYPE, 'one typed character', 0.22, 0.045, 0.204],
  ['press',   'Button/Granular, Button, Select (26).wav',          'a button pressed', 0.32, 0.12, 0],
  ['copy',    'Button/Granular, Button, Select (14).wav',          'something copied', 0.30, 0.10, 0],
  ['confirm', 'Button/Granular, Button, Select (23).wav',          'the main action taken: a plan made, marked done, shown', 0.38, 0.20, 0],
  ['land',    'Button/Granular, Button, Select (16).wav',          'the square landing on the envelope', 0.30, 0.14, 0],
  ['seal',    'Impact & Hit/Mini Impact (ball).wav',               'the seal pressed on', 0.42, 0.26, 0],
  ['fly',     'Transition/Whoosh/Deep Whoosh   (5).wav',           'the square leaving the shelf', 0.32, 0.55, 0],
  ['lift',    'Transition/Whoosh/Deep Whoosh   (4).wav',           'the seal lifting off the envelope', 0.24, 0.45, 0],
  ['open',    'Transform/Flip.wav',                                'the envelope flap turning back', 0.34, 0.55, 0],
  ['rise',    'Transition/Botanical/Botanical Whoosh  (5).wav',    'the card rising out of the envelope', 0.36, 1.20, 0],
  ['rest',    'Button/Granular, Button, Select (24).wav',          'the card or seal coming to rest', 0.28, 0.25, 0],
  ['turn',    'Transition/Whoosh/Deep Whoosh   (9).wav',           'the card turned over', 0.36, 0.60, 0],
  ['start',   'Transition/Botanical/Botanical Whoosh  (4).wav',    'the card becoming the start page', 0.32, 2.30, 0],
];
const manifest = { note: 'Made by the lab from the source pack; see README.md here.', pack: 'Botanica v3.1', cues: {} };
for (const [cue, file, use, gain, maxLen, off] of SET) {
  const f = path.join(SRC, file); const { sr, L, R, n } = read(f);
  const i0 = Math.floor(off * sr), i1 = Math.min(n, i0 + Math.ceil((maxLen + 0.2) * sr));
  let peak = 0; for (let i = i0; i < i1; i++) { const a = Math.max(Math.abs(L[i]), Math.abs(R[i])); if (a > peak) peak = a; }
  const th = peak * 0.03; let a = i0, z = i1 - 1;
  while (a < i1 && Math.max(Math.abs(L[a]), Math.abs(R[a])) < th) a++;
  while (z > a && Math.max(Math.abs(L[z]), Math.abs(R[z])) < th * 0.5) z--;
  const start = Math.max(off, a / sr - 0.003), end = Math.min(i1 / sr, Math.min(z / sr + 0.06, start + maxLen));
  const len = end - start, fade = Math.min(0.12, len * 0.35), vol = (0.7 / peak);   // peaks at about -3 dB
  const out = path.join(OUT, cue + '.mp3');
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', start.toFixed(4), '-t', len.toFixed(4), '-i', f,
    '-af', `volume=${vol.toFixed(4)},afade=t=in:st=0:d=0.002,afade=t=out:st=${(len - fade).toFixed(4)}:d=${fade.toFixed(4)}`,
    '-ar', '44100', '-ac', '2', '-codec:a', 'libmp3lame', '-b:a', '128k', '-map_metadata', '-1', '-write_xing', '1', out]);
  manifest.cues[cue] = { file: cue + '.mp3', use, gain, seconds: +len.toFixed(3), source: file.replace(/ +/g, ' ') };
  console.log(cue.padEnd(8), (len.toFixed(3) + 's').padEnd(7), (fs.statSync(out).size / 1024).toFixed(1).padStart(6) + ' KB', ' from', file);
}
fs.writeFileSync(path.join(OUT, 'cues.json'), JSON.stringify(manifest, null, 2) + '\n');
