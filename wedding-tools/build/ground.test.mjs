import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import fs from "node:fs";
import test from "node:test";
import { part } from "../engine.mjs";
import { DRAWER_BELOW, lookAt, OPEN_FROM } from "../host/widths.mjs";
import { plain, rules } from "./css.mjs";

/* Before a tool can be drawn the page has its first lines already, its edges and its ring, on the pixels where the tool is going to have them (src/components/app/wedding/tools/ground.tsx).
   Both are written by hand. So whoever changes one of these in a tool hears it here, and changes ground.module.css with it: otherwise it jumps each time somebody opens the tool. */

const GROUND = "src/components/app/wedding/tools/ground.module.css", ground = fs.readFileSync(new URL(`../../${GROUND}`, import.meta.url), "utf8");
/* the sheets of a tool that say how long the lines of its first picture are, and in which colours, in the order in which the build joins them (parts.mjs) */
const TOOLS = { guests: ["guests/base.css", "guests/kit.css", "guests/list.css", "guests/marks.css", "guests/tabs.css", "guests/light.css"], money: ["money/base.css", "money/kit.css", "money/view.css", "money/coin.css", "money/light.css"], seating: ["seating/shell.css", "seating/seat.css", "seating/light.css"], run: ["guests/base.css", "guests/kit.css", "run/day.css", "guests/light.css"] };

/* ---------- reading a sheet ---------- */
/** Whether an at-rule is on. vw and h: the window. cqw: the room in it. Nothing else is asked here. */
const isOn = (head, { vw, cqw, h }) => head.slice(1).split(",").some((one) => { const asks = [...one.matchAll(/\(([^()]*)\)/g)]; return asks.length > 0 && asks.every(([, q]) => { const m = /^(min|max)-(width|height):\s*([\d.]+)px$/.exec(q), is = !m ? 0 : m[2] === "height" ? h : head.startsWith("@container") ? cqw : vw; return !!m && (m[1] === "min" ? is >= +m[3] : is <= +m[3]); }); });
/** Every declaration in a sheet, in its order: under which at-rules, for what, and what it says. */
const lines = (css, under = []) => rules(css).flatMap(({ head, body }) => (body === undefined ? [] : head[0] === "@" ? (/^@(media|container)/.test(head) ? lines(body, [...under, head]) : []) : rules(`${body.trim().replace(/;$/, "")};`).map(({ head: said }) => ({ under, of: head.replace(/\s+/g, " "), name: said.slice(0, said.indexOf(":")).trim(), value: said.slice(said.indexOf(":") + 1).trim() }))));
const compiled = new Map(), clamp = (a, v, b) => Math.max(a, Math.min(v, b));
/** A length in pixels. inner: what a percentage is of. */
const px = (value, all, size) => {
  if (!compiled.has(value)) { const js = value.replace(/\b(calc|minmax|min|max)\(/g, (_, f) => ({ calc: "(", min: "Math.min(" })[f] ?? "Math.max(").replace(/var\((--[\w-]+)\)/g, '$("$1")').replace(/([\d.]+)(px|vw|vh|cqw|%)/g, (_, n, unit) => (unit === "px" ? n : `(${n} / 100 * size.${{ "%": "inner", vh: "h" }[unit] ?? unit})`)); compiled.set(value, new Function("clamp", "size", "$", `return ${js};`)); }
  return compiled.get(value)(clamp, size, (name) => px(all[name], all, size));
};
/** What holds in one window, out of these. Each at-rule is asked once for a window. */
const holds = (list, size) => { const on = (size.on ??= new Map()), all = {}; for (const { under, name, value } of list) if (under.every((head) => { if (!on.has(head)) on.set(head, isOn(head, size)); return on.get(head); })) all[name] = value; return all; };

/** Which of the tool's lengths each of the ground's is: its name, or the rule it stands in, what that says about it, and which part of that. */
const EDGES = { "--m": "--m", "--top": "--head", "--under": "--under" };
const SAME = {
  guests: { ...EDGES, "--ring": "--ring1", "--gap": "--g1", "--right": "--rr", "--down": "--rt", "--row": "--tabh", "--between": "--tabg", "--t": [":root", "--tabf", / (\S+)\//], "--th": [":root", "--tabf", /\/(\S+) /], "--in": [".tab", "gap"], "--find": [".fnd", "width"], "--ends": [".tre", "gap"] },
  money: { ...EDGES, "--ring": "--coin", "--gap": "--cg", "--down": "--ct", "--row": "--bar", "--big": "--bigb", "--t": "--t1", "--th": "--t1h", "--between": [".tabs1", "gap"], "--in": [".tab1", "gap"], "--ends": [".find1", "gap"], "--free": [".purse", "padding-bottom"], "--all": [".duo.big1", "width"] },
  seating: { ...EDGES, "--find": [".find, .fg", "width"], "--row": [".head", "grid-template-rows", /^\S+ (\S+)$/], "--seat": [/^\.seat(\.on|:is\(\.on, \.bye\))/, "grid-template-columns", /^((?:\w+\((?:[^()]|\([^()]*\))*\))|\S+) /], "--between": [".tabs", "gap"], "--t": [".tab", "font-size"], "--th": [".tab", "line-height"] },
  run: { ...EDGES, "--under": [".body1", /^margin(-top)?$/, /^(\S+)/], "--ring": "--ring1", "--gap": "--g1", "--down": "--rtop", "--right": "--rright", "--row": [".tabs1", "height"], "--between": [".tbs1", "gap"], "--t": [".tb1", "font-size"], "--th": [".tb1", "line-height"], "--in": [".tb1", "gap"], "--ends": [".te1", "gap"], "--add": [/^\.addf(:not\(:focus-within, \.full\))?$/, "width"] },
};
/** Both sides for one tool: the ground's own lines, and the tool's, for each length. */
const sidesOf = (tool, files, its) => {
  const list = files.flatMap((f) => lines(plain(part(f)))), only = (what) => list.filter((l) => (typeof what === "string" ? l.of === what : what.test(l.of)));
  return { tool, mine: [...its.filter((l) => l.of === ".page"), ...its.filter((l) => l.of === `.page[data-tool="${tool}"]`)] /* what is said for one tool goes before what is said for all of them, wherever it stands */, root: only(":root"), same: Object.entries(SAME[tool]).map(([name, of]) => (typeof of === "string" ? { name, of } : { name, of: String(of[1]), piece: of[2], list: of[0] === ":root" ? null : only(of[0]).filter((l) => (typeof of[1] === "string" ? l.name === of[1] : of[1].test(l.name))).map((l) => ({ ...l, name: String(of[1]) })) })) };
};

test("the ground of a tool has the tool's own lengths, in every window and beside an open and a folded sidebar", () => {
  const its = lines(plain(ground)), both = Object.entries(TOOLS).map(([tool, files]) => sidesOf(tool, files, its)); let looked = 0;
  const edges = [900, 912, 960, 1100, 1101, ...[941, 1037, 1061, 1142, 1182, 1277, 1442, 1513, 1514, 1742, 1802].flatMap((n) => [248, 56].flatMap((side) => [n + side + 10, n + side + 11]))], widths = [...new Set([...edges, ...Array.from({ length: 250 }, (_, i) => DRAWER_BELOW + i * 7)])];
  for (const width of widths) for (const side of width < OPEN_FROM ? [56] : [248, 56]) for (const h of [640, 650, 700, 730, 759, 770, 800, 860, 953, 979, 1014]) {
    const cqw = width - side - 10, look = lookAt(width, side), here = { vw: width, cqw, h }, size = { vw: look, h };
    for (const { tool, mine: own, root: names, same } of both) {
      const mine = holds(own, here), root = holds(names, size); here.inner = cqw + 2 - 2 * px(mine["--m"], mine, here); size.inner = cqw + 2 - 2 * px(root["--m"], root, size);
      for (const { name, of, piece, list } of same) {
        const said = list ? holds(list, size)[of] : root[of], value = piece ? piece.exec(said ?? "")?.[1] : said;
        assert.ok(value && mine[name], `${name} in ${tool}: both of them say it (${of}: ${said}, ${mine[name]})`); if (value === "auto") { assert.equal(mine[name], "100%", `${name}: as wide as there is room`); continue; }
        looked += 1; const a = px(mine[name], mine, here), b = px(value, root, size);
        assert.ok(Math.abs(a - b) < .01, `${name} in ${GROUND} is ${a} in a window of ${width} by ${h} beside ${side}, and in ${tool} it is ${b}. Bring them together`);
      }
    }
  }
  assert.ok(looked > 200000, String(looked));
});

test("the points Guests' ring begins with are as large on the ground, however many stand in it", () => {
  /* the tool works them out for its canvas (guests/marks.js), the ground in its sheet */
  const tool = /^const shapeOf = .*$/m.exec(part("guests/marks.js"))?.[0]; assert.ok(tool, "guests/marks.js still has shapeOf and dotOf in one line");
  const RG = { size: 0 }, [shapeOf, dotOf] = new Function("RG", "ROUND", `${tool.replace(/\/\/ whoever can't come.*$/, "")}\nreturn [shapeOf, dotOf];`)(RG, 2 * Math.PI), its = lines(plain(ground)), of = (what) => Object.fromEntries(its.filter((l) => l.of === what).map(({ name, value }) => [name, value]));
  for (const ring of [232, 236, 250, 320.4, 364, 480, 488.37]) for (const n of [2, 3, 12, 47, 48, 60, 83, 90, 140, 260, 462]) {
    RG.size = ring; const s = shapeOf(n), all = { ...of(".points"), ...(n < 48 && of(".points[data-few]")), "--ring": `${ring}px`, "--of": String(n) }; assert.ok(Math.abs(s.mid / ring - .45375) < 1e-9, "they stand on the same circle");
    for (const [name, k] of [["--point", "free"], ["--point-no", "no"]]) assert.ok(Math.abs(px(all[name], all, {}) - dotOf(s, k)) < .01, `${name} in ${GROUND} is ${px(all[name], all, {})} with ${n} in a ring of ${ring}, and in guests it is ${dotOf(s, k)}. Bring them together`);
  }
});

test("the circles on the ground are the ones the tools draw", () => {
  /* a tool works its own out as it draws it (guests/marks.js, money/ring.js, run/arc.js), and the ground has it written down (RINGS) */
  const LINES = "src/components/app/wedding/tools/ground.tsx", tsx = fs.readFileSync(new URL(`../../${LINES}`, import.meta.url), "utf8"), numbers = (words) => (words?.match(/-?[\d.]+/g) ?? []).map(Number);
  const mine = Object.fromEntries([...tsx.matchAll(/^ {2}(guests|money|run): \["(-[^"]+)", "(M[^"]+)", ([\d.]+)(?:, ([\d.]+))?\],$/gm)].map(([, tool, box, d, wide, inside]) => [tool, { box: numbers(box), d: numbers(d), wide: +wide, inside: +inside }])), theirs = (file, what) => { const found = what.exec(part(file)); assert.ok(found, `${file} still says how large its circle is`); return found.slice(1).map(Number); };
  const bring = (tool, it, its) => assert.deepEqual(it, its, `The circle of ${tool} in ${LINES} (RINGS) is another one than the tool's. Bring them together`), round = (r) => [0, -r, r, r, 0, 0, 1, 0, r, r, r, 0, 0, 1, 0, -r];
  bring("guests", [mine.guests.box, mine.guests.d], [[-100, -100, 200, 200], round(90.75)]); assert.match(tsx, /\br: "45\.375%"/, "and its points stand on the same one (the test above)");
  const [half, r, wide] = theirs("money/ring.js", /\bC = ([\d.]+), R = ([\d.]+)(?: \/\*.*?\*\/)?, WIDE = ([\d.]+),/), [edges] = theirs("money/ring.js", /\be\.style\.strokeWidth = w; l\.style\.strokeWidth = \(w - ([\d.]+)\)/); bring("money", mine.money, { box: [-half, -half, 2 * half, 2 * half], d: round(r), wide, inside: wide - edges /* what is left over has a fine line round it */ });
  assert.equal(/\.ring \[data-edge\] \{ stroke: none; \}/.test(ground), !/\.cring \.edge\b/.test(plain(part("money/phone.css"))), `On a phone that line is on the ground exactly when the tool draws it there: money/phone.css and the rule for .ring [data-edge] in ${GROUND} say different things`);
  /* on a phone, and on a narrow one */ const onPhone = (list, of, name, width) => list.findLast((l) => of.test(l.of) && l.name === name && l.under.at(-1) === `@media (max-width: ${width}px)`)?.value, its = lines(plain(ground));
  for (const [file, name] of [["guests/phone.css", "--ring1"], ["money/phone.css", "--coin1"]]) for (const width of [900, 389]) { const said = onPhone(lines(plain(part(file))), /^:root$/, name, width); assert.ok(said, `${file} says it up to ${width}`); assert.equal(onPhone(its, /^\.page:is\(\[data-tool="guests"\], \[data-tool="money"\]\)$/, "--ring", width === 900 ? 899 : width), said, `The ring in ${file} has another size than on a phone's ground in ${GROUND}, up to ${width}`); }
  const [open, far] = theirs("run/arc.js", /\bOPEN = ([\d.]+), RING = ([\d.]+),/), box = theirs("run/arc.js", /\bviewBox="(\S+) (\S+) (\S+) (\S+)"/), [end] = theirs("run/arc.js", /\bd: line\(RING, from \+ ([\d.]+), to - \1\)/), a = (open - end) * Math.PI / 180, [x, y] = [far * Math.sin(a), -far * Math.cos(a)].map((n) => +n.toFixed(2));
  bring("run", [mine.run.box, mine.run.d], [box, [-x, y, far, far, 0, 1, 1, x, y]]);
});

/* ---------- the colours ---------- */
/** Which of a tool's colours each of the ground's is. */
const INK = { "--g-fg": "--fg", "--g-fg2": "--fg2", "--g-fg3": "--fg3", "--g-rule": "--rule", "--g-soft": "--rule-soft", "--g-edge": "--edge", "--g-btn": "--btn", "--g-field": "--field", "--g-on": "--indigo" };
const COLOURS = {
  guests: { ...INK, "--g-yes": "--mk-yes", "--g-waiting": "--mk-waiting", "--g-no": "--mk-no", "--g-new": "--mk-new", "--g-free": "--mk-free" },
  money: { ...INK, "--g-ring": "--coin-left", "--g-ring-edge": "--coin-edge" },
  seating: { "--g-fg": "--fg", "--g-fg2": "--fg-2", "--g-fg3": "--fg-3", "--g-rule": "--rule", "--g-soft": "--rule-soft", "--g-edge": "--edge", "--g-btn": "--btn", "--g-on": "--accent", "--g-card": "--card-edge" },
  run: { ...INK, "--g-rule2": "--rule2", "--g-thread": "--thread" },
};
const LIGHT = ':root[data-theme="light"]', LIT = ':global(html[data-theme="light"])';
/** One way to write a colour: its own names taken out, and the app's without what stands in for them. */
const said = (value, all) => value.replace(/var\((--[\w-]+)(?:, ?((?:[^()]|\([^()]*\))*))?\)/g, (_, name) => (name in all ? said(all[name], all) : `var(${name})`)).replace(/\s+/g, "").replace(/\.(\d*?)0+(?=[,)])/g, ".$1").toLowerCase();

test("the ground is in the tool's own colours, in both looks", () => {
  const its = lines(plain(ground)).filter((l) => !l.under.length), named = (list) => Object.fromEntries(list.map(({ name, value }) => [name, value]));
  for (const [tool, files] of Object.entries(TOOLS)) for (const light of [false, true]) {
    const list = files.flatMap((f) => lines(plain(part(f)))).filter((l) => !l.under.length), theirs = named([...list.filter((l) => l.of === ":root"), ...(light ? list.filter((l) => l.of === LIGHT) : [])]);
    const mine = named([".ground", ...(light ? [`${LIT} .ground`, `${LIT} .page[data-tool="${tool}"]`] : [])].flatMap((of) => its.filter((l) => l.of === of)));
    for (const [name, of] of Object.entries(COLOURS[tool])) { assert.ok(mine[name] && theirs[of], `${tool}: both of them have ${name}, ${of}`); assert.equal(said(mine[name], mine), said(theirs[of], theirs), `${name} in ${GROUND} is not ${of} of ${tool} in the ${light ? "light" : "dark"} look. Bring them together`); }
  }
});

test("in the light look nothing on the ground is gray, and neither is what stands there when a tool can't come", () => {
  const BROKEN = "src/components/app/wedding/wedding-error.module.css", OWN = /^--(g|v3)-/; let looked = 0;
  for (const [file, text] of [[GROUND, ground], [BROKEN, fs.readFileSync(new URL(`../../${BROKEN}`, import.meta.url), "utf8")]]) {
    const all = lines(plain(text)), light = all.filter((l) => l.of.startsWith(LIT));
    for (const { name, value } of light) for (const [hit, hex, rgb] of value.matchAll(/#([\da-f]{3,8})\b|rgba?\(([^)]*)\)/gi)) {
      const c = hex ? (hex.length < 6 ? [...hex].map((x) => x + x) : hex.match(/../g)).slice(0, 3).map((x) => parseInt(x, 16)) : rgb.split(/[\s,/]+/).slice(0, 3).map(Number); looked += 1;
      assert.ok(c.every((n) => n === 255) || Math.max(...c) - Math.min(...c) >= 6, `${file}: ${name} is ${hit}, and that is gray`);
    }
    /* the app's own light look has gray in its words and lines (src/ds/v3.css). Its ground, and what lies on it, are white */
    const has = new Set(light.map((l) => l.name)); for (const { of, name, value } of all) for (const [, use] of value.matchAll(/var\((--v3-[\w-]+)/g)) if (!OWN.test(name) && !of.startsWith(LIT)) assert.ok(has.has(use) || /^--v3-(canvas|surface|page-w|radius-xl|on-accent)$/.test(use), `${file}: ${of} takes ${use} from the app, and in the light look that is gray`);
  }
  assert.ok(looked > 20, String(looked));
});

/* How these lines look, at a computer and on a phone. The number is what these rules were when the ground was last brought to them. What only happens under a pointer or a finger, or while something moves, isn't on the ground: it is left out where a pattern stands in place of the names. */
const LINE = [".titlerow", ".tl", ".who", ".who h1", ".who .meta", ".who .meta b", ".tr", ".add1", ".who:has(.far1)", ".who :has(> .far1)", ".far1", ".btn"], FIND = [".find", ".find input", ".find input::placeholder", ".finder", ".finder input", ".finder input::placeholder", ".find, .fg", ".fg", ".fg .ico"];
const AT_REST = (of) => of.split(/,(?![^()]*\))/).some((one) => !/:hover|:focus|:active|\.anim\b|aria-pressed|data-my-(warm|find|kb|small|full|arr)|::-webkit|\.off\b/.test(one.replace(/:not\((?:[^()]|\([^()]*\))*\)/g, "")));
const LOOK = {
  "guests/base.css": [[".btn"], "4f897184"],
  "guests/kit.css": [[...LINE, ".lnk"], "cf0a6e04"],
  "guests/list.css": [[".two-c", ".left"], "f08c8925"],
  "guests/ring.css": [[".rt"], "35edbe5a"],
  "guests/tabs.css": [/^(\.two-c\.now, \.titlerow|\.rt\.now|\.now > \.left|(h2)?(\.four )?\.(tabs|tbl|tab|tw|tm|tline|tre|fnd|fgo)\b(?!.*\.fgx)|\.four\b|\.btn\.addg)/, "7262e1c5"],
  "guests/marks.css": [[".mring", ".mcv", ".mcv canvas"], "bda5f7af"],
  "guests/phone.css": [[".two-c", ".left", ".ph-top", ".ph-top .mring"], "b68bfb8c"],
  "money/base.css": [[".btn"], "4f897184"],
  "money/kit.css": [LINE, "7fc0ffa5"],
  "money/view.css": [[...FIND, ".duo", ".left", ".duo > .left"], "66a955b4"],
  "money/coin.css": [/^(\.titlerow\.big1|\.duo\.big1\b(?!.*(list|pane)).*|\.coin|\.cring|\.cring > svg|\.cring \.(p|left|edge)|\.purse.*|.*\.sum:not\(\.ask\)( > \.fig( > :is\((label, \.lb|\.big, \.keep5)\)| > p)?)?|\.duo:has\(\.sum\.ask\)|\.sum\.ask.*|\.sum \.fig p|\.cut|\.bar1.*|\.tabs1|\.tab1.*|\.mark1|\.find1.*)$/, "b681bb66"],
  "money/phone.css": [[".duo", ".left", ".ph-top .cring", ".ph-top .coin", ".coin", ".cring"], "a79eb703"],
  "run/day.css": [/^(\.body1|\.left|\.titlerow \.tl|\.(tabs1|tbs1|tb1|tw1|tline1|te1|pr1|mr1|addf|ap|ph2|side1|arc1)\b.*|\.thread path)$/, "992ee4a7"],
  "seating/shell.css": [[...LINE, ...FIND, ".head", ".head > .who", ".head > .tr", ".head .meta", ".head .meta > .way", ".meta > span", ".head:has(.far1)", ".menu", ".menu .ico", ".tools", ".btn.add1", ".add1 > span", ".add1 .ico", ".find-b", ".find-b .ico", ".tabs", ".tab", ".tab::after", '.tab[aria-selected="true"]', '.tab[aria-selected="true"]::after', ".tab span", ".tab span::after", ".panel"], "78160a3b"],
  "seating/seat.css": [[".seat.on, .seat.bye", ".seat:is(.on, .bye)", ".seat .foot", ".hh"], "f85a2090"],
  "frame/phone.css": [[...LINE, ".ph-menu", ".ph-menu .ico", ".add1 .ico", ".add1 > span", ":is(.find, .finder)", ":is(.find, .finder) > .ico", ":is(.who, .tl:has(.said) .who) .meta", ".titlerow .who", ".titlerow .who > :not(h1)"], "ea6e70a8"],
};

test("the first line of a tool still looks as it does on the ground", () => {
  for (const [file, [of, was]] of Object.entries(LOOK)) {
    const found = lines(plain(part(file))).filter((l) => (Array.isArray(of) ? of.includes(l.of) : of.test(l.of) && AT_REST(l.of))).map(({ under, of, name, value }) => `${[...under, of].join(" ")} { ${name}: ${value} }`), now = createHash("sha256").update(found.join("\n")).digest("hex").slice(0, 8);
    assert.ok(found.length, `${file} still has them`);
    assert.equal(now, was, `In wedding-tools/${file} one of the rules of the first lines is another one now (${Array.isArray(of) ? of.join("  ") : of}). The page draws the same lines before the tool is there. Bring ${GROUND} to it, look at both, and put ${now} here`);
  }
  /* where Guests has no room for the field that finds, and so only its magnifier, is said in a line of its own. With four tabs it is measured, and what they need is --needs in ground.tsx: 884.71 for the names in Geist at 18 px and what stands between, 12.114 for each figure */
  assert.ok(part("guests/tabs.js").includes("const tight = (S) => { if (innerWidth <= 1400) return true; if (making(S)) return false; const l = tabsOf(S); if (l.length < 4) return false; if (innerWidth < 1772 || innerHeight < 760) return true; const f = facts(S), row = field(\"tabs\")?.offsetWidth || innerWidth - 920; return l.reduce((a, [t, n]) => a + inkOf1(n, \"600 18px\") + inkOf1(\"0\", \"500 18px\") * Math.max(2, String(inTab(f, t)).length) + (t === \"notInvited\" ? 10 : 25), 90) + 190 + 124 + 10 + 24 > row; };") && /@container \(max-width: 1513px\) \{ \.row\[data-four\] \.find \{ width: 36px; \}/.test(ground), `Where Guests has only the magnifier is another rule now (tight in wedding-tools/guests/tabs.js). Bring .find in ${GROUND} to it, and that line here`);
});
