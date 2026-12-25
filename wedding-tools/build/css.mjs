// The tools' style sheets were written for a page of their own. In the app they stand in a shadow root, beside a
// sidebar that can be folded. Three things are turned here, and nothing else. No rule weighs more or less than before.
//
// 1. WIDTHS. A rule by the window's width is about the room the tool has. In the demo that room was the window less
//    the menu it draws at that width (248, 208, 56 or 48). In the app it is the window less the sidebar (248, or 56
//    folded). So every width stands between two § marks, and host/widths.mjs puts in what it is beside the sidebar.
// 2. THE ROOT. `:root`, `html` and `body` are three elements that stand in for them: an attribute for the one that
//    counted as an attribute, a name for the two that counted as names.
// 3. THE DOCUMENT'S OWN. `@font-face` and `@property` only work in a document, so they are handed back apart.

/* ---------- reading ---------- */

/** Where a piece that opens here ends. Strings are read as strings, and a web address in `url()` may hold anything. */
const ends = (s, i) => {
  const c = s[i];
  if (c === '"' || c === "'") { for (i += 1; i < s.length && s[i] !== c; i += 1) if (s[i] === "\\") i += 1; return i + 1; }
  if (c === "(" || c === "[" || c === "{") {
    const shut = { "(": ")", "[": "]", "{": "}" }[c]; if (c === "(" && /url$/i.test(s.slice(i - 3, i)) && !/^\(\s*["']/.test(s.slice(i, i + 9))) return s.indexOf(")", i) + 1;
    for (i += 1; i < s.length && s[i] !== shut;) i = /["'([{]/.test(s[i]) ? ends(s, i) : i + 1; if (i >= s.length) throw new Error("a bracket that never closes: " + s.slice(-80)); return i + 1;
  }
  return i + 1;
};
/** Comments go, but not out of a string. */
export const plain = (css) => { let out = ""; for (let i = 0; i < css.length;) { if (css.startsWith("/*", i)) { const to = css.indexOf("*/", i + 2); if (to < 0) throw new Error("a comment that never closes"); i = to + 2; out += " "; continue; } const to = css[i] === '"' || css[i] === "'" ? ends(css, i) : i + 1; out += css.slice(i, to); i = to; } return out; };
/** The rules in a sheet, one after the other: { head, body }. A line without a block has no body. */
export const rules = (css) => {
  const list = []; let at = 0;
  for (let i = 0; i < css.length;) {
    if (css[i] === ";") { const head = css.slice(at, i).trim(); if (head) list.push({ head }); i += 1; at = i; continue; }
    if (css[i] === "{") { const to = ends(css, i); list.push({ head: css.slice(at, i).trim(), body: css.slice(i + 1, to - 1) }); i = to; at = i; continue; }
    i = ends(css, i);
  }
  const left = css.slice(at).trim(); if (left) throw new Error("a rule without an end: " + left.slice(0, 80));
  return list;
};
const byComma = (s) => { const l = []; let at = 0; for (let i = 0; i < s.length;) { if (s[i] === ",") { l.push(s.slice(at, i)); i += 1; at = i; } else i = ends(s, i); } l.push(s.slice(at)); return l.map((x) => x.trim()).filter(Boolean); };

/* ---------- turning ---------- */

const tight = (s) => s.replace(/\s+/g, " ").trim();
/** `:root`, `html` and `body`, wherever they stand in a selector, and what has come under a pointer that rests (frame/frame.js). */
export const selector = (s) => {
  let out = "";
  for (let i = 0; i < s.length;) {
    if (s[i] === '"' || s[i] === "'" || s[i] === "[") { const to = ends(s, i); out += s.slice(i, to); i = to; continue; }
    const rest = s.slice(i), root = /^:root(?![\w-])/.exec(rest), hover = /^:hover(?![\w-])/.exec(rest), name = /(^|[\s,(>+~])$/.test(out) && /^(html|body)(?![\w-])/.exec(rest);
    if (root) { out += "[data-my-root]"; i += 5; } else if (hover) { out += ":hover:not(:where([data-my-cool]))"; i += 6; } else if (name) { out += `wt-${name[1]}`; i += 4; } else { out += s[i]; i += 1; }
  }
  return tight(out);
};
const media = (s) => {
  const out = s.replace(/\(\s*(min|max)-width\s*:\s*([\d.]+)px\s*\)/g, (_, way, n) => (way === "min" ? `(min-width:§f${n}§px)` : `(max-width:§u${n}§px)`));
  if (/width/.test(out.replace(/\((?:min|max)-width:§[uf][\d.]+§px\)/g, ""))) throw new Error("a width this build can't read: " + s); return tight(out);
};
const worth = (s) => tight(s.replace(/(?<![\w.#-])(\d*\.?\d+)vw\b/g, (_, n) => (+n === 100 ? "var(--wt-window)" : `calc(var(--wt-window) * ${+(n / 100).toFixed(6)})`))).replace(/\s*;\s*/g, ";").replace(/;$/, "");

/** One sheet, turned. `apart` takes what belongs in the document. `mouse`: every rule for a pointer only counts where there is one (Seating's own way, see its build in the demo). */
export const turned = (css, { apart = [], mouse = false } = {}) => {
  const each = (text, inKeys) => rules(text).map(({ head, body }) => {
    if (body === undefined) throw new Error("this line has no block: " + head);
    if (/^@(font-face|property)\b/.test(head)) { apart.push(`${tight(head)}{${tight(body)}}`); return ""; }
    if (/^@media\b/.test(head)) return `${media(head)}{${each(body)}}`;
    if (/^@(supports|container|layer)\b/.test(head)) return `${tight(head)}{${each(body)}}`;
    if (/^@keyframes\b/.test(head)) return `${tight(head)}{${each(body, true)}}`;
    if (head.startsWith("@")) throw new Error("this build doesn't know " + head);
    if (/[{}]/.test(body.replace(/"[^"]*"|'[^']*'/g, ""))) throw new Error("rules inside a rule: " + head);
    if (inKeys) return `${tight(head)}{${worth(body)}}`;
    if (!mouse || !head.includes(":hover")) return `${selector(head)}{${worth(body)}}`;
    const l = byComma(head), on = l.filter((x) => x.includes(":hover")), off = l.filter((x) => !x.includes(":hover"));
    return `${off.length ? `${selector(off.join(", "))}{${worth(body)}}` : ""}@media (hover:hover){${selector(on.join(", "))}{${worth(body)}}}`;
  }).join("\n");
  return each(plain(css)).replace(/\n{2,}/g, "\n").trim();
};
