// The measured gate for one direction.
//
//   node gate.mjs --key=d1            build the configs, scan the source, run the audit, write the result
//   node gate.mjs --key=d1 --loose    as above, but admit Master 4's own palette in every state (diagnostic
//                                     only: a loose pass is recorded as loose and is not the gate)
//
// (--strict is still accepted and changes nothing: strict is the default since 3 December 2026.)
//
// What it does:
//   0. Refuses to run (exit 2) if shared/palette.json and shared/tokens.css disagree about
//      the hexes the roles use, or if <key>/tokens-add.json is malformed.
//   1. Builds audit/<key>/elevate.config.json from shared/palette.json: the roles palette
//      plus <key>/tokens-add.json proposals, the brief's desk states, viewports 1440x900
//      and 390x844, Geist and Geist Mono at 400 and 600, and the radius, duration and
//      easing ladders (type ramp empty until the lock), plus the two protected values of
//      Master 4's rail (palette.json "rail"), because the rail draws in working views.
//   2. Builds audit/<key>/guest/elevate.config.json for the guest state: the same, plus
//      Master 4's own palette, radii and durations, because the guest page renders Master
//      4 itself and Master 4 is protected. Working views never get Master 4's palette.
//   3. Scans the direction's own source (<key>.html and everything under <key>/) for
//      colour literals the browser audit cannot see or cannot parse: canvas fills,
//      color-mix() of two colours, hsl()/oklch()/lab(), and hexes or rgb() off the palette.
//   4. Holds the lab's browser lock (refreshing it so a long run is never taken over) and
//      runs the elevate skill's audit.mjs:
//        desk  1440x900, dark, every desk state except guest
//        guest 1440x900, dark, guest (with Master 4's palette and ladders)
//        phone 390x844,  dark, the phone states
//        light 1440x900, light, the light states (theme passed as ?v=light)
//   5. Writes audit/<key>/result.json (per run, per state, per category: count and the
//      first offenders; the static findings; anything ignored and why), prints a short
//      summary and exits 1 on any failure, including an audit that did not run.
//
// <key>/tokens-add.json, optional, is either a list of colours
//   [{ "name": "...", "hex": "#rrggbb", "why": "..." }]
// or an object { "colors": [...], "radii": [px], "durations": [s], "easings": ["cubic-bezier(...)"] }.
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, readFile, readdir, stat, utimes, writeFile } from "node:fs/promises";
import path from "node:path";
import { LAB, withLock } from "./browser.mjs";
import { DESK_STATES, PHONE_STATES, LIGHT_STATES } from "./frames.mjs";

const AUDIT_SCRIPT = "C:/Users/ethan/.claude/skills/elevate/scripts/audit.mjs";
const CHROMIUM = "C:/Users/ethan/AppData/Local/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-win64/chrome-headless-shell.exe";
const LOCK = path.join(LAB, ".browser.lock");
const CATEGORIES = ["colors", "weights", "families", "contrast", "targets", "radii", "motion", "ramp", "leading"];
const FIRST = 5;

const args = new Map(process.argv.slice(2).map((raw) => {
  const [k, ...rest] = raw.replace(/^--/, "").split("=");
  return [k, rest.length ? rest.join("=") : "true"];
}));
const key = args.get("key");
if (!key || !/^d[0-9]+$/.test(key)) { console.error("usage: node gate.mjs --key=d1 [--loose]"); process.exit(2); }
const loose = args.get("loose") === "true";
const refuse = (msg) => { console.error(`gate: ${msg}`); process.exit(2); };

if (!existsSync(path.join(LAB, `${key}.html`))) refuse(`${key}.html does not exist in the lab`);
if (!existsSync(AUDIT_SCRIPT)) refuse(`the elevate audit is missing at ${AUDIT_SCRIPT}`);

/* ── 0. inputs ──────────────────────────────────────────────────── */

const palette = JSON.parse(await readFile(path.join(LAB, "shared", "palette.json"), "utf8"));
const hex6 = (h) => {
  const x = h.replace("#", "").toLowerCase();
  return "#" + (x.length === 3 || x.length === 4 ? x.slice(0, 3).split("").map((c) => c + c).join("") : x.slice(0, 6));
};
const rgbHex = (r, g, b) => "#" + [r, g, b].map((n) => Math.round(Number(n)).toString(16).padStart(2, "0")).join("");

/* palette.json "roles" must list exactly the colours tokens.css uses. */
{
  const css = (await readFile(path.join(LAB, "shared", "tokens.css"), "utf8")).replace(/\/\*[\s\S]*?\*\//g, "");
  const used = new Set([
    ...[...css.matchAll(/#[0-9a-fA-F]{3,8}\b/g)].map((m) => hex6(m[0])),
    ...[...css.matchAll(/rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)/g)].map((m) => rgbHex(m[1], m[2], m[3])),
  ]);
  const listed = new Set(palette.roles.map((p) => p.hex.toLowerCase()));
  const notListed = [...used].filter((h) => !listed.has(h));
  const notUsed = [...listed].filter((h) => !used.has(h));
  if (notListed.length || notUsed.length) refuse(`shared/palette.json and shared/tokens.css disagree: in tokens.css but not palette.json ${JSON.stringify(notListed)}; in palette.json but not tokens.css ${JSON.stringify(notUsed)}`);
}

let add = { colors: [], radii: [], durations: [], easings: [] };
const addPath = path.join(LAB, key, "tokens-add.json");
if (existsSync(addPath)) {
  let raw;
  try { raw = JSON.parse(await readFile(addPath, "utf8")); } catch (e) { refuse(`${key}/tokens-add.json is not valid JSON: ${e.message}`); }
  const list = Array.isArray(raw) ? { colors: raw } : raw;
  add = {
    colors: list.colors ?? list.palette ?? [],
    radii: list.radii ?? [],
    durations: list.durations ?? [],
    easings: list.easings ?? [],
  };
  for (const c of add.colors) {
    if (!/^#[0-9a-fA-F]{6}$/.test(c.hex ?? "")) refuse(`${key}/tokens-add.json: "${c.name}" needs a 6-digit hex, got "${c.hex}"`);
    if (!c.name) refuse(`${key}/tokens-add.json: ${c.hex} needs a "name"`);
    if (!c.why) refuse(`${key}/tokens-add.json: "${c.name}" needs a "why"`);
  }
  for (const r of add.radii) if (typeof r !== "number" || !(r >= 0)) refuse(`${key}/tokens-add.json: radii are numbers of px, got ${JSON.stringify(r)}`);
  for (const d of add.durations) if (typeof d !== "number" || !(d > 0 && d < 5)) refuse(`${key}/tokens-add.json: durations are seconds (0.18, not 180), got ${JSON.stringify(d)}`);
  for (const e of add.easings) if (!/^cubic-bezier\(\s*[-\d.]+\s*,\s*[-\d.]+\s*,\s*[-\d.]+\s*,\s*[-\d.]+\s*\)$/.test(e)) refuse(`${key}/tokens-add.json: easings are "cubic-bezier(a, b, c, d)", got ${JSON.stringify(e)}`);
}

const entry = (p, origin) => ({ name: p.name, hex: p.hex.toLowerCase(), origin });
const roles = palette.roles.map((p) => entry(p, "role"));
const master4 = [...palette.master4.light, ...palette.master4.dark].map((p) => entry(p, "master4"));
const proposed = add.colors.map((p) => ({ ...entry(p, "proposal"), why: p.why }));
const uniq = (list) => [...new Set(list)];
const sortNum = (list) => uniq(list.map(Number)).sort((a, b) => a - b);
const rail = palette.rail ?? { radii: [], durations: [] };

function config({ master, states, withMaster4Palette, withMaster4Ladders }) {
  return {
    name: `app-front-end ${key}`,
    product: "Signal Studio app: project management for non-technical teams",
    generatedBy: "gate.mjs from shared/palette.json; do not edit by hand",
    master,
    gate: 9.5,
    states,
    variants: ["dark", "light"],
    defaultVariant: "dark",
    viewports: [
      { name: "1440x900", width: 1440, height: 900 },
      { name: "390x844", width: 390, height: 844, isMobile: true },
    ],
    palette: [...roles, ...(withMaster4Palette ? master4 : []), ...proposed],
    families: ["Geist", "Geist Mono"],
    weights: [400, 600],
    ladders: {
      radii: sortNum([...palette.radii, ...rail.radii, ...add.radii, ...(withMaster4Ladders ? palette.master4.radii : [])]),
      durations: sortNum([...palette.durations, ...rail.durations, ...add.durations, ...(withMaster4Ladders ? palette.master4.durations : [])]),
      easings: uniq([...palette.easings, ...add.easings, ...(withMaster4Ladders ? palette.master4.easings : [])]),
      typeRamp: [],
    },
    proposals: proposed,
  };
}

const auditDir = path.join(LAB, "audit", key);
const guestDir = path.join(auditDir, "guest");
await mkdir(guestDir, { recursive: true });

const mainConfig = config({ master: `../../${key}.html`, states: DESK_STATES, withMaster4Palette: loose, withMaster4Ladders: false });
const guestConfig = config({ master: `../../../${key}.html`, states: ["guest"], withMaster4Palette: true, withMaster4Ladders: true });
await writeFile(path.join(auditDir, "elevate.config.json"), JSON.stringify(mainConfig, null, 2) + "\n");
await writeFile(path.join(guestDir, "elevate.config.json"), JSON.stringify(guestConfig, null, 2) + "\n");

/* ── 1. the static scan: what a computed-style audit cannot see ──── */

async function sourceFiles() {
  const out = [path.join(LAB, `${key}.html`)];
  const walk = async (dir) => {
    if (!existsSync(dir)) return;
    for (const name of await readdir(dir)) {
      const full = path.join(dir, name);
      if ((await stat(full)).isDirectory()) await walk(full);
      else if (/\.(html?|css|m?js|svg)$/i.test(name)) out.push(full);
    }
  };
  await walk(path.join(LAB, key));
  return out;
}

const allowedHex = new Set(mainConfig.palette.map((p) => p.hex));
const nearPalette = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return mainConfig.palette.some((p) => {
    const [pr, pg, pb] = [1, 3, 5].map((i) => parseInt(p.hex.slice(i, i + 2), 16));
    return Math.abs(r - pr) <= 1 && Math.abs(g - pg) <= 1 && Math.abs(b - pb) <= 1;
  });
};
/* Blank out comments but keep line numbers. */
const blank = (s) => s.replace(/\S/g, " ");
const stripComments = (text) => text
  .replace(/<!--[\s\S]*?-->/g, blank)
  .replace(/\/\*[\s\S]*?\*\//g, blank)
  .replace(/(^|[\s;{}(,])\/\/[^\n]*/g, (m, lead) => lead + blank(m.slice(lead.length)));

function balanced(text, open) {
  let depth = 0;
  for (let i = open; i < text.length; i++) {
    if (text[i] === "(") depth++;
    else if (text[i] === ")" && --depth === 0) return text.slice(open + 1, i);
  }
  return text.slice(open + 1);
}

async function staticScan() {
  const findings = [];
  for (const file of await sourceFiles()) {
    const rel = path.relative(LAB, file).replaceAll("\\", "/");
    const text = stripComments(await readFile(file, "utf8"));
    const lineOf = (i) => text.slice(0, i).split("\n").length;
    const push = (i, value, why) => findings.push({ file: rel, line: lineOf(i), value: value.slice(0, 80), why });
    // A hex counts where a colour value can stand: after ':', ',', '(' or '=' (a CSS value, an
    // argument), or as a quoted six- or eight-digit string (a JS colour, an SVG fill). A CSS id
    // selector (#bad {) or a quoted "#add" link is left alone; the browser audit sees those on the page.
    for (const m of text.matchAll(/(^|[^\w&#-])(['"]?)#([0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})(?![\w-])/g)) {
      const digits = m[3];
      const before = text.slice(0, m.index + m[1].length).replace(/\s+$/, "").slice(-1);
      const valueSpot = /[:,(=]/.test(before) && !m[2];
      const quotedColour = !!m[2] && digits.length >= 6;
      if (!valueSpot && !quotedColour) continue;
      const hex = hex6(digits);
      if (!allowedHex.has(hex) && !nearPalette(hex)) push(m.index + m[1].length, `#${digits}`, "off the palette: use a role");
    }
    for (const m of text.matchAll(/\b(rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\(/gi)) {
      const fn = m[1].toLowerCase();
      const body = balanced(text, m.index + m[0].length - 1);
      if (/var\(|\$\{|\+/.test(body)) continue; // built from a role or a variable
      if (fn === "rgb" || fn === "rgba") {
        const n = body.split(/[\s,/]+/).filter(Boolean).map(Number);
        if (n.length >= 3 && n.slice(0, 3).every(Number.isFinite)) {
          const hex = rgbHex(n[0], n[1], n[2]);
          if (!allowedHex.has(hex) && !nearPalette(hex)) push(m.index, `${fn}(${body})`, "off the palette: use a role");
        }
        continue;
      }
      push(m.index, `${fn}(${body})`, `${fn}() colours are not role values: use a role (at an alpha if needed)`);
    }
    for (const m of text.matchAll(/color-mix\(/gi)) {
      const body = balanced(text, m.index + m[0].length - 1);
      if (!/\btransparent\b/i.test(body)) push(m.index, `color-mix(${body})`, "mixing two colours makes a new one the palette does not hold: mix a role with transparent, or propose the colour");
    }
  }
  return findings;
}

const staticFindings = await staticScan();

/* ── 2. runs ────────────────────────────────────────────────────── */

const RUNS = [
  { name: "desk", lab: auditDir, viewport: "1440x900", theme: "dark", states: DESK_STATES.filter((s) => s !== "guest") },
  { name: "guest", lab: guestDir, viewport: "1440x900", theme: "dark", states: ["guest"] },
  { name: "phone", lab: auditDir, viewport: "390x844", theme: "dark", states: PHONE_STATES },
  { name: "light", lab: auditDir, viewport: "1440x900", theme: "light", states: LIGHT_STATES },
];

function runAudit(run) {
  return new Promise((resolve) => {
    const env = { ...process.env };
    if (existsSync(CHROMIUM)) env.ELEVATE_CHROMIUM = CHROMIUM;
    const child = spawn(process.execPath, [
      AUDIT_SCRIPT, `--lab=${run.lab}`, "--json",
      `--viewport=${run.viewport}`, `--states=${run.states.join(",")}`, `--v=${run.theme}`,
    ], { cwd: LAB, env, windowsHide: true });
    let out = "", err = "";
    child.stdout.on("data", (d) => { out += d; });
    child.stderr.on("data", (d) => { err += d; });
    child.on("error", (e) => resolve({ code: -1, out, err: String(e) }));
    child.on("close", (code) => resolve({ code, out, err }));
  });
}

/* A heading is never a hit target. The audit counts any [tabindex] element, so a
   heading given tabindex="-1" as a programmatic focus target (where focus lands
   after a sheet closes or a form is sent) would read as a 20px "button". Those, and
   only those, are set aside and listed under "ignored". */
const IGNORE = {
  targets: { test: (i) => /^h[1-6](\.|$)/.test(i.el), why: "a heading is a focus target, not a hit target" },
};

const result = {
  key,
  loose,
  when: new Date().toISOString(),
  audit: AUDIT_SCRIPT,
  config: path.relative(LAB, path.join(auditDir, "elevate.config.json")).replaceAll("\\", "/"),
  proposals: proposed,
  static: staticFindings,
  runs: {},
  totals: Object.fromEntries([...CATEGORIES, "static"].map((c) => [c, 0])),
  ignored: [],
  errors: [],
  pass: false,
};
result.totals.static = staticFindings.length;

await withLock(`gate ${key}`, async () => {
  /* browser.mjs treats a lock older than five minutes as abandoned; keep ours fresh. */
  const beat = setInterval(() => { const t = new Date(); utimes(LOCK, t, t).catch(() => {}); }, 30000);
  try {
    for (const run of RUNS) {
      const t0 = Date.now();
      const { code, out, err } = await runAudit(run);
      let report = null;
      try { report = JSON.parse(out); } catch { /* handled below */ }
      if (!report || !report.states) {
        result.errors.push(`${run.name}: the audit did not report (exit ${code}): ${(err || out).trim().split("\n").slice(-4).join(" | ").slice(0, 600)}`);
        result.runs[run.name] = { viewport: run.viewport, theme: run.theme, ran: false };
        continue;
      }
      const states = {};
      for (const [state, r] of Object.entries(report.states)) {
        const categories = {};
        for (const c of CATEGORIES) {
          let list = r[c] ?? [];
          if (IGNORE[c]) {
            for (const i of list.filter(IGNORE[c].test)) result.ignored.push({ run: run.name, state, category: c, ...i, why: IGNORE[c].why });
            list = list.filter((i) => !IGNORE[c].test(i));
          }
          categories[c] = { count: list.length, first: list.slice(0, FIRST) };
          result.totals[c] += list.length;
        }
        states[state] = { elements: r.counts?.elements ?? 0, failures: CATEGORIES.reduce((n, c) => n + categories[c].count, 0), categories };
        if ((r.counts?.elements ?? 0) < 10) result.errors.push(`${run.name}/${state}: only ${r.counts?.elements ?? 0} elements; the page may not have rendered`);
      }
      for (const s of run.states) if (!states[s]) result.errors.push(`${run.name}: no report for state ${s}`);
      result.runs[run.name] = { viewport: run.viewport, theme: run.theme, ran: true, exit: code, seconds: Math.round((Date.now() - t0) / 100) / 10, states };
    }
  } finally {
    clearInterval(beat);
  }
});

const failures = Object.values(result.totals).reduce((n, v) => n + v, 0);
result.pass = failures === 0 && result.errors.length === 0 && !loose;
await writeFile(path.join(auditDir, "result.json"), JSON.stringify(result, null, 2) + "\n");

/* ── 3. summary ─────────────────────────────────────────────────── */

const LABEL = { colors: "palette", weights: "weights", families: "families", contrast: "contrast", targets: "targets", radii: "radii", motion: "motion", ramp: "type ramp", leading: "leading" };
const describe = (c, i) => {
  if (c === "colors") return `${i.el} ${i.prop}: ${i.value}`;
  if (c === "contrast") return `${i.el} ${i.ratio}:1 (needs ${i.need}) "${i.text}"`;
  if (c === "targets") return `${i.el} ${i.w}x${i.h} "${i.label}"`;
  if (c === "radii") return `${i.el} ${i.px}px`;
  if (c === "motion") return `${i.el} ${i.duration ?? i.easing}`;
  if (c === "weights") return `${i.el} ${i.weight} "${i.text}"`;
  if (c === "families") return `${i.el} ${i.family}`;
  return `${i.el} "${i.text ?? ""}"`;
};

console.log(`\ngate ${key}${loose ? " (loose: Master 4's palette admitted everywhere; not a gate pass)" : ""}${proposed.length ? ` · ${proposed.length} proposed colour(s)` : ""}`);
console.log(`  static ${staticFindings.length ? `${staticFindings.length} colour literal(s) off the palette` : "pass"}`);
for (const f of staticFindings.slice(0, 8)) console.log(`           ${f.file}:${f.line} ${f.value} · ${f.why}`);
for (const [name, run] of Object.entries(result.runs)) {
  if (!run.ran) { console.log(`  ${name.padEnd(6)} did not run`); continue; }
  for (const [state, s] of Object.entries(run.states)) {
    const bad = CATEGORIES.filter((c) => s.categories[c].count);
    console.log(`  ${name.padEnd(6)} ${state.padEnd(10)} ${s.failures ? bad.map((c) => `${LABEL[c]} ${s.categories[c].count}`).join(", ") : "pass"}`);
    for (const c of bad) console.log(`           ${LABEL[c]}: ${describe(c, s.categories[c].first[0])}`);
  }
}
if (result.ignored.length) console.log(`  ignored ${result.ignored.length}: ${uniq(result.ignored.map((i) => `${i.el} (${i.why})`)).join("; ")}`);
for (const e of result.errors) console.log(`  error  ${e}`);
console.log(`\nTOTALS ${JSON.stringify(result.totals)}`);
console.log(`${result.pass ? "PASS" : "FAIL"} · ${path.relative(LAB, path.join(auditDir, "result.json")).replaceAll("\\", "/")}`);
process.exit(result.pass ? 0 : 1);
