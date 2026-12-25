import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import fs from "node:fs";
import test from "node:test";
import { part } from "../engine.mjs";
import { DRAWER_BELOW, lookAt, OPEN_FROM } from "../host/widths.mjs";
import { plain, rules } from "./css.mjs";

/* Before a tool can be drawn the page has its first line already, and its edges, on the pixels where the tool is going to have them (src/components/app/wedding/tools/ground.tsx).
   Both are written by hand. So whoever changes that line in a tool hears it here, and changes ground.module.css with it: otherwise it jumps each time somebody opens the tool. */

const GROUND = "src/components/app/wedding/tools/ground.module.css", ground = fs.readFileSync(new URL(`../../${GROUND}`, import.meta.url), "utf8");
const TOOLS = { guests: ["guests/kit.css", "guests/list.css"], money: ["money/kit.css", "money/view.css"], seating: ["seating/shell.css", "seating/seat.css"] };

/* ---------- reading a sheet ---------- */
/** Whether an at-rule is on. vw and h: the window. cqw: the room in it. Nothing else is asked here. */
const isOn = (head, { vw, cqw, h }) => head.slice(1).split(",").some((one) => { const asks = [...one.matchAll(/\(([^()]*)\)/g)]; return asks.length > 0 && asks.every(([, q]) => { const m = /^(min|max)-(width|height):\s*([\d.]+)px$/.exec(q), is = !m ? 0 : m[2] === "height" ? h : head.startsWith("@container") ? cqw : vw; return !!m && (m[1] === "min" ? is >= +m[3] : is <= +m[3]); }); });
/** Every declaration in a sheet, in its order: under which at-rules, for what, and what it says. */
const lines = (css, under = []) => rules(css).flatMap(({ head, body }) => (body === undefined ? [] : head[0] === "@" ? (/^@(media|container)/.test(head) ? lines(body, [...under, head]) : []) : rules(`${body.trim().replace(/;$/, "")};`).map(({ head: said }) => ({ under, of: head.replace(/\s+/g, " "), name: said.slice(0, said.indexOf(":")).trim(), value: said.slice(said.indexOf(":") + 1).trim() }))));
const compiled = new Map(), clamp = (a, v, b) => Math.max(a, Math.min(v, b));
/** A length in pixels. inner: what a percentage is of. */
const px = (value, all, size) => {
  if (!compiled.has(value)) { const js = value.replace(/\b(calc|minmax|min|max)\(/g, (_, f) => ({ calc: "(", min: "Math.min(" })[f] ?? "Math.max(").replace(/var\((--[\w-]+)\)/g, '$("$1")').replace(/([\d.]+)(px|vw|cqw|%)/g, (_, n, unit) => (unit === "px" ? n : `(${n} / 100 * size.${unit === "%" ? "inner" : unit})`)); compiled.set(value, new Function("clamp", "size", "$", `return ${js};`)); }
  return compiled.get(value)(clamp, size, (name) => px(all[name], all, size));
};
/** What holds in one window for whatever `mine` is. */
const holds = (list, mine, size) => { const all = {}; for (const { under, of, name, value } of list) if (mine(of) && under.every((head) => isOn(head, size))) all[name] = value; return all; };

test("the ground of a tool has the tool's own lengths, in every window and beside an open and a folded sidebar", () => {
  const its = lines(plain(ground)), theirs = Object.entries(TOOLS).map(([tool, files]) => [tool, files.flatMap((f) => lines(plain(part(f))))]); let looked = 0;
  const edges = [900, 912, 960, 1100, 1101, ...[1037, 1061, 1142, 1182, 1442, 1514].flatMap((n) => [248, 56].flatMap((side) => [n + side + 10, n + side + 11]))], widths = [...new Set([...edges, ...Array.from({ length: 250 }, (_, i) => DRAWER_BELOW + i * 7)])];
  for (const width of widths) for (const side of width < OPEN_FROM ? [56] : [248, 56]) for (const h of [640, 700, 770, 800, 979, 1000]) {
    const cqw = width - side - 10, mine = holds(its, (of) => of === ".page", { vw: width, cqw, h }), look = lookAt(width, side);
    for (const [tool, list] of theirs) {
      const size = { vw: look, h }, root = holds(list, (of) => of === ":root", size), seat = holds(list, (of) => /^\.seat(\.on|:is\(\.on, \.bye\))/.test(of), size)["grid-template-columns"]?.match(/^((?:\w+\((?:[^()]|\([^()]*\))*\))|\S+) /)[1];
      const is = (name) => { const all = { ...mine }, inner = cqw + 2 - 2 * px(mine["--m"], mine, { cqw }); return px(all[name], all, { cqw, inner }); }, has = (value) => px(value, root, { vw: look, inner: cqw + 2 - 2 * px(root["--m"], root, size) });
      for (const [name, value] of [["--m", root["--m"]], ["--top", root["--head"]], ["--under", root["--under"]], ["--side", root["--side"]], ["--g", root["--g"]], tool === "seating" ? ["--seat", seat] : ["--cp", root["--cp"]]]) {
        looked += 1; const [a, b] = [is(name), has(value)];
        assert.ok(Math.abs(a - b) < .01, `${name} in ${GROUND} is ${a} in a window of ${width} by ${h} beside ${side}, and in ${tool} it is ${b}. Bring them together`);
      }
      assert.equal(root["--add"], "144px", `the button that adds is as wide in ${GROUND}`);
    }
  }
  assert.ok(looked > 40000, String(looked));
});

/* How that line looks, at a computer and on a phone. The number is what these rules were when the ground was last brought to them. */
const LINE = [".titlerow", ".tl", ".who", ".who h1", ".who .meta", ".who .meta b", ".tr", ".add1", ".who:has(.far1)", ".who :has(> .far1)", ".far1", ".btn"], FIND = [".find", ".find input::placeholder", ".finder", ".finder input::placeholder", ".find, .fg"];
const LOOK = {
  "guests/base.css": [[".btn"], "4f897184"],
  "guests/kit.css": [LINE, "7fc0ffa5"],
  "guests/list.css": [[...FIND, ".two-c"], "618eb59c"],
  "guests/ring.css": [[".rt"], "35edbe5a"],
  "money/base.css": [[".btn"], "4f897184"],
  "money/kit.css": [LINE, "7fc0ffa5"],
  "money/view.css": [[...FIND, ".duo", ".col::before"], "7b404615"],
  "seating/shell.css": [[...LINE, ...FIND, ".head", ".head > .who", ".head > .tr", ".head .meta", ".head:has(.far1)", ".menu", ".menu .ico", ".tools", ".btn.add1", ".add1 .ico", ".find-b", ".tabs", ".tab", ".tab::after", '.tab[aria-selected="true"]', ".tab span", ".tab span::after", ".panel"], "cd560e73"],
  "seating/seat.css": [[".seat.on, .seat.bye", ".seat:is(.on, .bye)", ".seat .foot", ".hh"], "f85a2090"],
  "frame/phone.css": [[...LINE, ".ph-menu", ".ph-menu .ico", ".add1 .ico", ":is(.find, .finder)", ":is(.find, .finder) > .ico", ":is(.who, .tl:has(.said) .who) .meta"], "722e70b0"],
};

test("the first line of a tool still looks as it does on the ground", () => {
  for (const [file, [of, was]] of Object.entries(LOOK)) {
    const found = lines(plain(part(file))).filter((l) => of.includes(l.of)).map(({ under, of, name, value }) => `${[...under, of].join(" ")} { ${name}: ${value} }`), now = createHash("sha256").update(found.join("\n")).digest("hex").slice(0, 8);
    assert.ok(found.length, `${file} still has them`);
    assert.equal(now, was, `In wedding-tools/${file} one of the rules of the first line is another one now (${of.join("  ")}). The page draws the same line before the tool is there. Bring ${GROUND} to it, look at both, and put ${now} here`);
  }
});
