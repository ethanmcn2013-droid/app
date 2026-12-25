// How the leaves of Seating's tables are made: painted with Seating's own brush (seating/print.js) and put into one picture. Used by leaves.mjs. How it is read: host/leaves.mjs
// By night each is the painted leaf turned inside out, as light on the dark: ink is white and bare paper is nothing. That white is the same in all of them.
// By day it is the leaf itself, in the green of the sign. A leaf lets as much white through by day as it does of the dark by night, so it has the same shape, and only a colour of its own. Those colours come after the leaves, without a shape.
import assert from "node:assert/strict"; import { TREES } from "../host/leaves.mjs";

const W = 264, H = 168;
const MORE = 1.3, MILK = .72; // by day, against the print: a little more colour, and a good deal lighter. On white, at the size of a coin, the full ink of the print would be the darkest thing in the room
const STEP = 5; // of 255: nobody sees it, and it saves a third

/* By day a leaf has the soft green of the printed cards, and a little of its own: a birch is younger than an oak, and a yew is nearly blue. 1: young, -1: old and blue */
const OWN = { birch: .75, willow: .8, ash: .5, hazel: .35, beech: .55, linden: .6, aspen: .65, poplar: .5, rowan: .15, maple: .4, larch: .45, elm: .2, sycamore: .2, chestnut: .1, oak: 0, alder: -.1, hawthorn: .1, holly: -.35, cedar: -.45, juniper: -.6, pine: -.4, yew: -.5, sprig: .1, top: .1 };
/** In the page. Every tree's shape and its colour by day, and the top table's own shape by day. */
const paint = ({ TREES, W, H, OWN, MORE, MILK }) => {
  const { PRINT } = window.__t, one = (k, day) => {
    const art = PRINT.leafArt(k, true), [a, b, c, d] = art.box, w = c - a, h = d - b, z = Math.min(1.1 * Math.min(W / w, H / h), .8 * Math.sqrt(W * H / (w * h)), W / w, H / h);
    const x = Object.assign(document.createElement("canvas"), { width: W, height: H }).getContext("2d", { willReadFrequently: true }); x.translate((W - w * z) / 2, H - h * z); x.scale(z, z); PRINT.paintLeaf(x, art);
    // the top table has a white flower: turned over it would be a hole between two leaves, so its petals stay light and their edges dark. By day they are as white as they are painted
    const q = x.getImageData(0, 0, W, H).data, light = (l) => !day && k === "top" && l > .8 ? .35 + (l - .8) * 3 : (1 - l) * 1.3, shape = [], rgb = [];
    for (let i = 0; i < W * H; i++) {
      const [r0, g0, b0, o] = q.subarray(i * 4, i * 4 + 4), l = r0 * .3 + g0 * .59 + b0 * .11, own = (OWN[k] || 0) * .5, deep = 4 * (l / 255) * (1 - l / 255), more = (c) => Math.max(0, Math.min(255, l + (c - l) * MORE)), r = Math.min(255, more(r0) + own * 34 * deep), g = Math.min(255, more(g0) + (6 + own * 8) * deep), b = Math.max(0, more(b0) - own * 30 * deep), v = Math.min(255, day ? o : o * light(l / 255)); shape.push(v);
      const on = (c) => 255 + (c - 255) * MILK * o / 255, under = (c) => Math.max(0, Math.min(255, v > 5 ? 255 + (on(c) - 255) * 255 / v : 0)); rgb.push(under(r), under(g), under(b), v); // the colour that gives, over white, what the brush gives
    }
    return { shape, rgb };
  };
  return [...TREES.map((k) => one(k, false)), one("top", true)];
};

const long = (b, i) => { const n = b.readUInt32LE(i + 4); return 8 + n + (n & 1); }, chunk = (name, body) => { const head = Buffer.alloc(8); head.write(name, "latin1"); head.writeUInt32LE(body.length, 4); return Buffer.concat([head, body, Buffer.alloc(body.length & 1)]); };
/** A picture as the two parts of a WebP that say so: its shape and its colour. */
const parts = async (sharp, px, channels = 4, quality = 60) => { const b = await sharp(px, { raw: { width: W, height: H, channels } }).webp({ quality, alphaQuality: 100, effort: 6 }).toBuffer(), out = {}; for (let i = 12; i < b.length; i += long(b, i)) out[b.toString("latin1", i, i + 4)] = b.subarray(i, i + long(b, i)); return [out.ALPH, out["VP8 "]]; };
const white = (sharp, shape) => { const px = Buffer.alloc(W * H * 4, 255); shape.forEach((v, i) => { px[i * 4 + 3] = Math.min(255, Math.round(v / STEP) * STEP); }); return parts(sharp, px); };
/* where nothing is painted the colour goes on into the ground around it, so an edge never has a light line */
const green = async (sharp, { shape, rgb }) => {
  let n = 0; const mean = [0, 0, 0]; shape.forEach((v, i) => { if (v > 60) { n += v; for (const c of [0, 1, 2]) mean[c] += rgb[i * 4 + c] * v; } }); const px = Buffer.alloc(W * H * 4); for (let i = 0; i < W * H; i++) { const k = Math.min(1, shape[i] / 60); for (const c of [0, 1, 2]) px[i * 4 + c] = Math.round(rgb[i * 4 + c] * k + mean[c] / n * (1 - k)); px[i * 4 + 3] = Math.min(255, Math.round(shape[i] / STEP) * STEP); } return px;
};

/** `p`: a page of Seating with PRINT in its door for the checks. Gives the bytes of leaves.webp. */
export const make = async (p, sharp) => {
  const all = await p.evaluate(paint, { TREES, W, H, OWN, MORE, MILK }), n = TREES.length, night = await Promise.all(all.slice(0, n).map((l) => white(sharp, l.shape))), days = await Promise.all(all.map((l) => green(sharp, l)));
  assert.ok(night.every(([, colour]) => colour.equals(night[0][1])), "one white for all of them"); const flower = await parts(sharp, days[n], 4, 72), colours = await Promise.all(days.slice(0, n).map((px) => sharp(px, { raw: { width: W, height: H, channels: 4 } }).removeAlpha().raw().toBuffer().then((b) => parts(sharp, b, 3, 62))));
  const u24 = (n) => [n & 255, n >> 8 & 255, n >> 16], size = [...u24(W - 1), ...u24(H - 1)], frame = Buffer.from([0, 0, 0, 0, 0, 0, ...size, ...u24(600), 3]); // each stands for .6 seconds by itself, for whoever opens the file
  const body = Buffer.concat([Buffer.from("WEBP"), chunk("VP8X", Buffer.from([18, 0, 0, 0, ...size])), chunk("ANIM", Buffer.alloc(6)), ...[...night, flower, ...colours.map(([, c]) => [c])].map((l) => chunk("ANMF", Buffer.concat([frame, ...l])))]), head = Buffer.alloc(8); head.write("RIFF"); head.writeUInt32LE(body.length, 4); return Buffer.concat([head, body]);
};
