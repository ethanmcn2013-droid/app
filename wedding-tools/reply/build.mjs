// The page a guest opens, made ready for the app out of the demo's own parts and what stands beside this file.
//   node wedding-tools/reply/build.mjs   makes wedding-tools/made/reply.js. `pnpm wedding-tools` calls it, so `pnpm dev` and `pnpm build` do
// It holds the same functions twice: for the server, which makes the first screen with them, and as one small script for the phone, which takes over from there. Only what this page uses goes along:
// of all the changes to a plan just the one that a guest can make (CHANGE.send), of the names just how one is read. Something that isn't where it should be stops the build.
import fs from "node:fs"; import path from "node:path"; import { createHash } from "node:crypto"; import { createRequire } from "node:module"; import { fileURLToPath } from "node:url"; import { forApp } from "../for-app.mjs";

const here = path.dirname(fileURLToPath(import.meta.url)), at = (...p) => path.join(here, "..", ...p), need = createRequire(import.meta.url), ts = need("typescript"), esbuild = createRequire(need.resolve("tsx"))("esbuild");
/* with what the app has different in the demo's parts (for-app.mjs), the same for the screens, the server and this page */
const read = (f) => forApp(f, fs.readFileSync(at(f), "utf8").replace(/\r\n/g, "\n"));

/* ---------- taking apart ---------- */
const tree = (js) => ts.createSourceFile("part.js", js, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS);
const bound = (n) => (ts.isIdentifier(n) ? [n.text] : n.elements.flatMap((e) => (e.name ? bound(e.name) : [])));
const makes = (st) => (ts.isVariableStatement(st) ? st.declarationList.declarations.flatMap((d) => bound(d.name)) : ts.isFunctionDeclaration(st) ? [st.name.text] : []);
const uses = (n) => { const s = new Set(), go = (x) => { if (ts.isIdentifier(x)) s.add(x.text); ts.forEachChild(x, go); }; go(n); return s; };
const one = (l, what) => { if (l.length !== 1) throw new Error(`the build looks for ${what} once and finds it ${l.length} times`); return l[0]; };
const named = (statements, name, f) => one(statements.filter((s) => makes(s).includes(name)), `${name} in ${f}`);
/** An object with only these of its properties. */
const few = (text, name, keep) => {
  const t = tree(text), o = t.statements[0].declarationList.declarations.find((d) => bound(d.name).includes(name)).initializer, l = o.properties.filter((p) => keep.includes(p.name?.text)); if (l.length !== keep.length) throw new Error(`${name} has no ${keep.join(" or ")}`);
  return text.slice(0, o.getStart()) + `{ ${l.map((p) => p.getText()).join(", ")} }` + text.slice(o.getEnd());
};
/** Out of a part that keeps to itself, `const { a, b } = (() => { ... return { a, b }; })();`: only `want` and what it needs. */
const out = (f, want, only = {}) => {
  const all = tree(read(f)).statements, st = named(all, want, f), body = st.declarationList.declarations[0].initializer.expression.expression.body.statements;
  const l = body.filter((s) => !ts.isReturnStatement(s)).map((s) => { let text = s.getText(); for (const k in only) if (makes(s).includes(k)) text = few(text, k, only[k]); return { text, names: makes(s), uses: uses(tree(text)) }; }), take = new Set([want]);
  for (let n = 0; n !== take.size;) { n = take.size; for (const x of l) if (x.names.some((k) => take.has(k))) for (const u of x.uses) if (l.some((y) => y.names.includes(u))) take.add(u); }
  one(l.filter((x) => x.names.includes(want)), `${want} in ${f}`); return `const { ${want} } = (() => {\n${l.filter((x) => x.names.some((k) => take.has(k))).map((x) => x.text).join("\n")}\nreturn { ${want} };\n})();`;
};
/** Out of a part that shares its scope: only these statements. */
const some = (f, l, only = {}) => { const all = tree(read(f)).statements; return l.map((n) => { const t = named(all, n, f).getText(); return only[n] ? few(t, n, only[n]) : t; }).join("\n"); };
/** reply.js without the couple's own look at it: the page stands alone here. */
const page = () => {
  const f = "guests/reply.js", all = [...tree(read(f)).statements], cut = [named(all, "lookEl", f), named(all, "peekAt", f), one(all.filter((s) => /^OTHER\s*=/.test(s.getText())), "OTHER in " + f)];
  const acts = one(all.filter((s) => s.getText().startsWith("Object.assign(ACT")), "ACT in " + f), leave = one(acts.expression.arguments[1].properties.filter((p) => p.name.getText() === "gleave"), "gleave in " + f);
  return all.filter((s) => !cut.includes(s)).map((s) => (s === acts ? s.getText().replace(leave.getText() + ",", () => "") : s.getText())).join("\n");
};

/* ---------- putting together ---------- */
/* How the tools speak of the couple has a part of its own as soon as they know weddings without names, and then the others ask it */
const COUPLE = "core/couple.js", couple = () => (fs.existsSync(at(COUPLE)) ? [read(COUPLE)] : []);
const PAGE = () => [...couple(), read("guests/model.js"), out("guests/names.js", "nameOf"), out("guests/changes.js", "CHANGE", { CHANGE: ["send"] }), read("guests/words.js"), "const UI = {}, ACT = {}, TYPE = {};", some("guests/kit.js", ["ICO", "ico"], { ICO: ["tick"] })];
const THEN = () => [read("reply/plan.js"), page(), read("reply/page.js")];
/** What runs on the phone, as it is read. */
export const phone = () => [read("reply/old.js"), ...PAGE(), read("guests/motion.js"), read("reply/kit.js"), ...THEN(), read("reply/save.js"), read("guests/diary.js"), read("reply/way.js"), read("reply/start.js")].join("\n");
/** The page and the way of an answer without a screen, for the checks: whoever runs it brings a window of their own. */
export const logic = () => [...PAGE(), ...THEN(), read("reply/way.js")].join("\n");
/** What runs on the server, as it is read: a new one for every request, so nothing of one family can be left in it for the next. */
export const server = () => [...PAGE(), ...THEN(), read("guests/diary.js"), read("reply/server.js")].join("\n");

/** Of the demo's weddings the first, for the app's demo mode. Only there does anything of it run. */
const sample = () => [read("guests/model.js"), some("guests/weddings.js", ["GUEST", "wedding", "byPage", "mail", "MARA"]), out("guests/say.js", "keyFor"), read("reply/sample.js")].join("\n");

/* ---------- small, and for old phones ---------- */
/* Safari 12 is the last one for an iPhone 6. It can take apart an object; what it can't, and the build would have to turn, is a rare case that this page doesn't have */
const FOR = { target: ["safari12", "chrome70", "firefox68"], supported: { destructuring: true } }, inPage = (js) => js.replace(/<\/(script)/gi, "<\\/$1").replace(/<!--/g, "<\\!--").trim();
const small = async (js, o = {}) => { const r = await esbuild.transform(js, { minify: true, treeShaking: true, format: "iife", legalComments: "none", charset: "utf8", ...FOR, ...o }); if (r.warnings.length) throw new Error(r.warnings.map((w) => `${w.text} (${w.location?.lineText?.slice(0, 80)})`).join("\n")); return inPage(r.code); };
const styles = async () => {
  /* On a page of its own the page is as wide as the window, so what goes by its width goes by the window's, which every browser knows. The couple's own look at it isn't here */
  const look = read("guests/reply.css"), end = look.indexOf("/* the couple look at it"); if (end < 0) throw new Error("reply.css doesn't end as it did"); const mine = look.slice(0, end).replace(/@container gp \(max-width: (\d+)px\)/g, "@media (max-width: $1px)").replace(/container: gp \/ inline-size; /, "");
  if (/@container|container:/.test(mine)) throw new Error("a width in reply.css that this build doesn't know");
  return (await esbuild.transform([read("reply/page.css"), mine, read("reply/page-last.css")].join("\n"), { loader: "css", minify: true, ...FOR })).code.trim();
};

/* ---------- letters ---------- */
/* Geist in the pieces that next/font makes of it. The first is in the page itself, so the words are never seen in other letters and nothing jumps. The others too when a name has such a letter in it, and otherwise the browser gets one when somebody types it */
const PIECES = [
  ["latin", "U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD"],
  ["latin-ext", "U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C4,U+2113,U+2C60-2C7F,U+A720-A7FF"],
  ["vietnamese", "U+0102-0103,U+0110-0111,U+0128-0129,U+0168-0169,U+01A0-01A1,U+01AF-01B0,U+0300-0301,U+0303-0304,U+0308-0309,U+0323,U+0329,U+1EA0-1EF9,U+20AB"],
  ["cyrillic", "U+0301,U+0400-045F,U+0490-0491,U+04B0-04B1,U+2116"], ["cyrillic-ext", "U+0460-052F,U+1C80-1C8A,U+20B4,U+2DE0-2DFF,U+A640-A69F,U+FE2E-FE2F"],
];
const letters = () => PIECES.map(([name, range]) => ({ name, range, from: range.split(",").map((r) => r.slice(2).split("-").map((x) => parseInt(x, 16))).map(([a, b = a]) => [a, b]), data: fs.readFileSync(at("..", "public", "fonts", `geist-${name}.woff2`)).toString("base64") }));

const hash = (js) => `sha256-${createHash("sha256").update(js).digest("base64")}`;
/** Everything there is, and `text`: the file made/reply.js. */
export const all = async () => {
  const first = await small(read("reply/first.js"), { format: undefined, target: "es5" }), script = await small(phone()), css = await styles(), js = JSON.stringify;
  const text = `/* made by wedding-tools/reply/build.mjs out of the parts beside it. Change those */\nconst CSS = ${js(css)}, FIRST = ${js(first)}, SCRIPT = ${js(script)}, HASHES = ${js([hash(first), hash(script)])}, LETTERS = ${js(letters())};\n/** The page of one family. A new one for every request */\nexport const makeReply = () => {\n"use strict";\n${server()}\n};\n/** A family of the sample wedding, by the word in its link */\nexport const samplePlan = (code) => {\n"use strict";\n${sample()}\n};\n`;
  return { first, script, css, text };
};
/** made/reply.js, written in one go, and not at all when nothing is new. */
export const make = async (to = at("made", "reply.js")) => { const o = await all(); if (!fs.existsSync(to) || fs.readFileSync(to, "utf8") !== o.text) { fs.mkdirSync(path.dirname(to), { recursive: true }); const half = `${to}.${process.pid}.half`; fs.writeFileSync(half, o.text); try { fs.renameSync(half, to); } catch (e) { fs.rmSync(half, { force: true }); if (!fs.existsSync(to) || fs.readFileSync(to, "utf8") !== o.text) throw e; } } return o; }; // two tests at once make the same file

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) { const t0 = performance.now(); make().then((o) => console.log(`a guest's page: script ${Math.round(o.script.length / 1024)}, styles ${Math.round(o.css.length / 1024)} KB, ${Math.round(performance.now() - t0)} ms`)); }
