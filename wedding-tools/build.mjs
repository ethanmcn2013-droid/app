// The wedding tools (Guests, Money, Seating, Run sheet, and Home, which stands alone), made ready for the app out of their parts.
//   node wedding-tools/build.mjs                  makes wedding-tools/made: a module for each tool, one for the wedding under them and one for the frame. `pnpm dev` and `pnpm build` call it first
//   node wedding-tools/build.mjs --page <folder>  makes <folder>/index.html: the same in one page without the app, with a bar on the left as wide as the app's. For the checks
// Nothing in made/ is in Git but its types, so typecheck, lint and the tests need no build. A part that isn't where it should be stops the build.
import fs from "node:fs"; import path from "node:path"; import vm from "node:vm"; import { fileURLToPath } from "node:url";
import { turned } from "./build/css.mjs"; import { CORE, TOOLS } from "./build/parts.mjs"; import { rules as engine } from "./engine.mjs"; import { forApp } from "./for-app.mjs";

const here = path.dirname(fileURLToPath(import.meta.url)), at = (...p) => path.join(here, ...p);
const read = (f) => fs.readFileSync(at(f), "utf8").replace(/\r\n/g, "\n"), part = (f) => forApp(path.posix.normalize(f), read(f)); // a part as the app has it: the server's rules go through the same (engine.mjs)
const put = (f, s) => { fs.mkdirSync(path.dirname(f), { recursive: true }); if (fs.existsSync(f) && fs.readFileSync(f).equals(Buffer.from(s))) return; fs.writeFileSync(f + ".half", s); fs.renameSync(f + ".half", f); }; // in one go, and not at all when nothing is new: whoever watches the folder has nothing to do then

/* ---------- their letters ---------- */
/* Letters belong to the document, where the app has some called Geist too. So the tools' have names of their own. "Field" is Geist for the large fields: the cursor is as high as the letters say they are, and Geist says a third more than its digits */
const named = (s) => s.replace(/\bGeist\b(?!-)/g, "Wedding Geist");
const face = (name, file, more = "") => `@font-face{font-family:"${name}";src:url("${file}") format("woff2");font-weight:100 900;font-display:block;${more}}`;
const LETTERS = [["Wedding Geist", "Geist-Variable.woff2"], ["Wedding Geist Mono", "GeistMono-Variable.woff2"], ["Wedding Geist Field", "Geist-Variable.woff2", "ascent-override:80.5%;descent-override:9.5%;line-gap-override:0%"]];

/* ---------- their scripts ---------- */
const sound = (name, js) => { try { new vm.Script(js, { filename: name }); } catch (e) { const l = js.split("\n"), n = +(new RegExp(`${name}:(\\d+)`).exec(e.stack) || [0, 1])[1]; let i = n - 1; while (i > 0 && !l[i].startsWith("/* --- ")) i--; throw new Error(`${name}, ${l[i].slice(7, -7)}, line ${n - i - 1}: ${e.message}`); } return js; };
/* how wide and how high: asked of the window they were given, and not of the page's (host/window.mjs) */
const own = (js) => named(js.replace(/(?<![\w$.])inner(Width|Height)(?![\w$])/g, "window.inner$1"));
const join = (dir, l, text = (n) => part(`${dir}/${n}.js`)) => l.map((n) => `/* --- ${dir}/${n}.js --- */\n${text(n)}`).join("\n");
const once = (s, a, b) => { const n = s.split(a).length - 1; if (n !== 1) throw new Error(`the build looks for this once and finds it ${n} times: ${a.slice(0, 80)}`); return s.replace(a, () => b); };

/* ---------- their pictures ---------- */
/* The demo is one file, so its pictures stand in its scripts as text. Here each is a file of its own that the browser fetches and keeps by itself, and in the script stands ART[n], its address */
const pictures = (js, art) => js.replace(/"(UklGR[\w+/]{200,}={0,2})"/g, (_, text) => `ART[${art.push(Buffer.from(text, "base64")) - 1}]`);
/* The drawings are lines, and each is a file of its own as well: the browser fetches the ones a wedding has, and only when one is shown. In the script stands DRAWN.<name>(), which brings it */
const drawings = (dir) => Object.fromEntries(fs.readdirSync(at(dir)).filter((f) => f.endsWith(".json")).sort().map((f) => [f.slice(0, -5), read(`${dir}/${f}`)]));


/* ---------- what is there once ---------- */
/* Guests', Money's and Run sheet's rules stand in the wedding under all of them, and that is always there first. In the demo each of these tools brings them once more. Here it takes them from there, so there is less to fetch */
const stays = (dir) => Object.entries(CORE[dir]?.stays || {}).map(([n, line]) => { const l = line.exec(part(`${dir}/${n}.js`)); if (!l) throw new Error(`${dir}/${n}.js no longer has the line that stays with the tool: ${line}`); return l[0]; }).join("\n");
/** A part of these rules. The demo's weddings are only in the page of the checks: in the app a wedding comes from the server, and so does the sample one (made/sample.js). */
const rule = (dir, hooks) => (n) => (n === "weddings" && !hooks ? "const WEDDINGS = {};" : part(`${dir}/${n}.js`).replace(CORE[dir].stays?.[n] ?? "", ""));
const knows = (code) => vm.runInNewContext(`(() => { "use strict";\n${code}\nreturn (n) => { try { return eval("typeof " + n) !== "undefined"; } catch { return false; } }; })()`);
/** The names a tool needs of the parts that are lent to it: every word in the rest of its code that one of them has made known. */
const lent = (name, rest, hooks) => {
  const { js = [], lends = [] } = CORE[name] || {}, words = [...new Set(rest.match(/[A-Za-z_$][\w$]*/g))], out = []; if (!lends.length) return out;
  let code = "", before = new Set(words.filter(knows("")));
  for (const one of js) { const own = rule(name, hooks)(one); code += "\n" + own; const now = new Set(words.filter(knows(code))); if (lends.includes(one)) for (const w of now) if (!before.has(w)) { if (new RegExp(`^let [^;]*\\b${w}\\b`, "m").test(own)) throw new Error(`${name}/${one}.js: ${w} changes, so it can't be lent`); out.push(w); } before = now; }
  return out;
};
const taken = {}; // by tool, what it takes of them

const apart = []; // what the sheets have that only works in a document
/* The browser reads a function through when it is called for the first time, and these are the longest there are. Called with nothing they return at once, so that can be done long before somebody opens a tool (readAhead in host/open.mjs) */
const READ = (back) => `if (!window) return${back};`;
/** One tool: { css, make, art }. `make` is the text of a function that takes the window, the wedding and two things of the browser, and gives the function that the frame runs once. `art`: its pictures, in the order of ART. */
const tool = (name, { hooks }) => {
  const t = TOOLS[name], art = [], css = turned(named(t.css.map((f) => read(`${name}/${f}.css`)).join("\n")), { apart, mouse: t.mouse }); let js = [stays(name), join(name, [...t.js, ...(hooks && t.scenes || [])].filter((f) => !CORE[name]?.lends?.includes(f)))].filter(Boolean).join("\n");
  if (hooks && t.after) js = once(js, t.after, `${t.after}\n${t.hook}`); if (t.begin) js += `\n/* --- it begins --- */\n${t.begin}`; if (hooks && !t.after) js += `\n${t.hook}`;
  js += `\n/* --- frame/joint-${name}.js --- */\n${read(`frame/joint-${name}.js`)}`; taken[name] = lent(name, js, hooks); if (taken[name].length) js = `const { ${taken[name].join(", ")} } = CORE.rules.${name};\n${js}`;
  const make = `(window, CORE, localStorage, getSelection) => function (addEventListener, removeEventListener, setTimeout, clearTimeout, requestAnimationFrame, cancelAnimationFrame, requestIdleCallback, cancelIdleCallback, document, location, WHOLE) {\n"use strict";\n${READ("")}\nconst matchMedia = (q) => window.matchMedia(q);\n${own(pictures(js, art))}\n}`;
  sound(name, `(${make})`); return { name, title: t.title, css, make, art, drawn: t.drawings ? drawings(`${name}/${t.drawings}`) : {} };
};
const rules = (dir, hooks) => `(() => {\n${join(dir, CORE[dir].js, rule(dir, hooks))}\nreturn { ${[...new Set([...CORE[dir].gives.split(/,\s*/), ...taken[dir]])].join(", ")} };\n})()`;
/** The wedding under all three. DOOR: the way to the server (src/lib/wedding/tools/door.ts), or null when nothing is saved there. SAMPLE: the wedding that opens then. */
const FIRST = "if (DOOR) { ALL.first = () => DOOR.first.W; Core.links = DOOR.first.links; Core.start(\"first\"); }"; // the wedding of the page is the one that opens. Until core/net.js does it, which sends what changes as well
const core = ({ hooks }) => {
  const make = `(window, document, localStorage, DOOR, SAMPLE) => {\n${READ(" null")}\nconst { addEventListener, removeEventListener, setTimeout, clearTimeout } = window;\nconst CORE = (() => {\n"use strict";\n${join("core", CORE.first)}\nconst G = ${rules("guests", hooks)};\nconst M = ${rules("money", hooks)};\nconst Run = ${rules("run", hooks)};\n${join("core", CORE.js)}\nif (SAMPLE) ALL.mara = () => SAMPLE;\n${CORE.js.includes("net") ? "" : FIRST}\nreturn { ${CORE.gives}, rules: { guests: G, money: M, run: Run } };\n})();\nreturn CORE;\n}`;
  sound("core", `(${own(make)})`); return own(make);
};
const frame = () => { const js = read("frame/frame.js"), tail = js.indexOf('if (typeof module !== "undefined")'); if (tail < 0) throw new Error("the frame doesn't end as it did"); return named(js.slice(js.indexOf("const makeWhole = ") + "const makeWhole = ".length, tail).trim().replace(/;$/, "")); };
/* What the frame's own sheets have is the left bar, the light that goes along it and the menu with the demo's weddings (frame/frame.css, frame/light.css). All of that is the app's here, so none of it comes in */
const frameCss = () => "";

/** All of it. `hooks`: the door for the checks (window.__t). */
export const all = ({ hooks = false } = {}) => {
  apart.length = 0; const parts = Object.keys(TOOLS).map((n) => tool(n, { hooks })), o = { tools: parts, core: core({ hooks }), frame: frame(), frameCss: frameCss(), sample: mara() };
  const props = [...new Set(apart.filter((r) => r.startsWith("@property")))], faces = apart.filter((r) => r.startsWith("@font-face")), known = LETTERS.map(([n]) => n);
  for (const f of faces) if (!known.includes(/font-family:\s*"([^"]+)"/.exec(f)?.[1])) throw new Error("letters this build doesn't know: " + f.slice(0, 120));
  return { ...o, props, document: (url) => [...LETTERS.map(([n, file, more]) => face(n, url(file), more)), ...props].join("\n") };
};

const head = "/* made by wedding-tools/build.mjs out of the parts beside it. Change those */\n", mara = () => engine({ samples: true }).WEDDINGS.mara();
/** The sample wedding alone, for a test that needs nothing else (hers/ready.mjs). */
export const makeSample = (W = mara()) => put(at("made/sample.js"), `${head}export const sample = ${JSON.stringify(W)};\n`);
/** Writes made/, which is what the app takes. */
export const make = () => {
  const o = all(), js = JSON.stringify;
  const art = o.tools.flatMap((t) => t.art.map((bytes, i) => ({ name: `${t.name}-${i}.webp`, bytes }))); for (const { name, bytes } of art) put(at("made/art", name), bytes);
  for (const f of fs.existsSync(at("made/art")) ? fs.readdirSync(at("made/art")) : []) if (!art.some((a) => a.name === f)) fs.rmSync(at("made/art", f)); // a picture that is no longer in the parts
  for (const t of o.tools) for (const [n, text] of Object.entries(t.drawn)) put(at("made/drawn", `${n}.js`), `${head}export default ${text};\n`);
  for (const t of o.tools) put(at("made", `${t.name}.js`), `${head}${t.art.map((_, i) => `import art${i} from "./art/${t.name}-${i}.webp";\n`).join("")}const ART = [${t.art.map((_, i) => `art${i}.src`).join(", ")}];\nconst DRAWN = { ${Object.keys(t.drawn).map((n) => `${n}: () => import("./drawn/${n}.js")`).join(", ")} };\nexport const tool = { name: ${js(t.name)}, title: ${js(t.title)}, pictures: ART, css: ${js(t.css)}, make: ${t.make} };\n`);
  put(at("made/core.js"), `${head}export const makeCore = ${o.core};\n`); makeSample(o.sample); put(at("made/frame.js"), `${head}export const frameCss = ${js(o.frameCss)};\nexport const makeWhole = ${o.frame};\n`);
  put(at("made/document.css"), head + o.document((f) => `../fonts/${f}`) + "\n"); return o;
};

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const flag = process.argv.indexOf("--page"), t0 = performance.now();
  if (flag > 0) {
    const { page } = await import("./build/page.mjs"), folder = process.argv[flag + 1]; if (!folder) throw new Error("which folder?   node wedding-tools/build.mjs --page <folder>");
    const html = page(all({ hooks: true }), read, (f) => fs.readFileSync(at("fonts", f)).toString("base64")); put(path.join(path.resolve(folder), "index.html"), html); console.log(`${path.join(folder, "index.html")}, ${Math.round(html.length / 1024)} KB, ${Math.round(performance.now() - t0)} ms`);
  } else {
    const o = make(); console.log(`wedding tools: ${o.tools.map((t) => `${t.name} ${Math.round((t.make.length + t.css.length) / 1024)}`).join(", ")}, core ${Math.round(o.core.length / 1024)}, frame ${Math.round(o.frame.length / 1024)} KB, ${Math.round(performance.now() - t0)} ms`);
  }
}
