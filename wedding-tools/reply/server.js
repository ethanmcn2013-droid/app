/* ===== the page as the server makes it =====
   screen(w)              the whole page for the plan of one family (plan.js), as the text of a document
   sorry(why)             the page when there is nothing to show: "gone", "limited" or "broken"
   send(w, say, seen)     { say, kept, w }: what of an answer still counts, which of it somebody else has answered in the meantime, and the plan with it in it
   calendar(w)            { name, text }: the day as a file for their calendar, or null without a day
   head: what stands in the head before the styles, made by the app: the title, the card that messages show, the icons */
const wire = (S, w) => ({ ...w, note: S.households[0].note, people: S.households[0].people.map(({ id, first, last, child, plusOf, reply, diet, allergy, ate, needs }) => ({ id, first, last, child, plusOf, reply, diet, allergy, ate, needs })) });
const typed0 = (w) => [...w.couple, w.called, w.host, w.place, w.where, w.at, w.eveningAt, w.note, ...w.people.flatMap((p) => [p.first, p.last, p.allergy, p.needs])].filter(Boolean).join("");
/* only the letters this page has go into it. The others are named with their address, and no browser asks for them until somebody types one */
const lettersFor = (t) => LETTERS.map((p, i) => { const has = !i || [...t].some((c) => { const n = c.codePointAt(0); return p.from.some(([a, b]) => n >= a && n <= b); }); return `@font-face{font-family:"Geist";font-style:normal;font-weight:100 900;font-display:${has ? "block" : "swap"};src:url(${has ? `data:font/woff2;base64,${p.data}` : `/fonts/geist-${p.name}.woff2`}) format("woff2");unicode-range:${p.range}}`; }).join("");
/* Whatever anybody typed goes through esc(). Should something ever slip through, this page still runs nothing but its own two scripts, and talks to nobody but the app */
const RULES = `default-src 'none'; script-src ${HASHES.map((h) => `'${h}'`).join(" ")}; style-src 'unsafe-inline'; img-src 'self' data:; font-src 'self' data:; connect-src 'self'; form-action 'none'; base-uri 'none'`;
const doc = (head, text, root, end = "") => `<!DOCTYPE html>
<html lang="en" class="guest">
<head>
<meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${RULES}">
${head}
<style>${lettersFor(text)}${CSS}</style>
${end ? `<noscript><style>.ns{display:block}.gs-all{display:none}</style></noscript><script>${FIRST}</script>\n` : ""}</head>
<body><div id="root">${root}</div><div id="ghosts"></div>${end}</body>
</html>
`;
const screen = (w, head = "") => {
  UI.reply = HID; UI.g = FRESH_G(); const S = planOf(w), root = bookish(guestEl(S)), alone = `<p class="ns" data-k="ns">${curl(aloneWords(S))}</p>`; if (!root.includes("</header>")) throw new Error("the page has no head to put its words under");
  return doc(head, typed0(w), S.day && S.today > S.day ? root : root.replace("</header>", () => `</header>${alone}`), `<div class="net" id="net" role="status"><span></span></div><script type="application/json" id="plan">${JSON.stringify(w).replace(/[<>&\u2028\u2029]/g, (c) => "\\u" + c.charCodeAt(0).toString(16).padStart(4, "0"))}</script><script>${SCRIPT}</script>`);
};
return {
  screen, sorry: (why, head = "") => doc(head, "", goneEl(why)),
  send: (w, x, seen) => { const S = planOf(w), kept = clashes(S, x, seen), say = without(x, kept), was = JSON.stringify(factsOf(S)), ate = S.households[0].people.map((p) => p.ate).join(); CHANGE.send(S, HID, say); return { say, kept, w: wire(S, w), changed: JSON.stringify(factsOf(S)) !== was || S.households[0].people.map((p) => p.ate).join() !== ate }; },
  calendar: (w) => { if (!w.day) return null; const S = planOf(w), name = `${gName(S)}, ${dayText(S.day)}`.replace(/\u00a0/g, " "); return { name, text: diaryText(S, S.households[0]) }; },
};
