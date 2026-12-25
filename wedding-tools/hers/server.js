/* ===== the page as the server makes it =====
   screen(sheet, head, { rev, zone, worker })     the whole page, as the text of a document. sheet: as the server sends it to anybody who has the link. rev: the number that says whether anything is new. zone: whose clock it is ("Europe/Rome"), where the app knows where the wedding is. Without it her phone's own clock counts: on the day she is standing there, and a phone takes on the time of the country it is in. guess: the zone the first picture is drawn for when there is none, because the server can't ask the phone (the app passes on what the host says about where the request comes from; without that it is Dublin). worker: "/day/worker.js", where the app serves `worker`: then the page opens without any signal too
   worker                                 what the app serves there, as text/javascript (worker.js)
   sorry(why, head)                       the page when there is nothing to show: "gone", "limited" or "broken"
   head: what stands in the head before the styles, made by the app: the title, the card that messages show, the icons. What a page on the home screen needs is here
   now, today: the minute and the day it is drawn for, where the clock isn't to be asked (the checks).  shift: so many ms is the clock of the page ahead (door.mjs) */
/* only the letters this page has go into it. The others are named with their address, and no browser asks for them until they are needed */
const lettersFor = (t) => LETTERS.map((p, i) => { const has = !i || [...t].some((c) => { const n = c.codePointAt(0); return p.from.some(([a, b]) => n >= a && n <= b); }); return `@font-face{font-family:"Geist";font-style:normal;font-weight:100 900;font-display:${has ? "block" : "swap"};src:url(${has ? `data:font/woff2;base64,${p.data}` : `/fonts/geist-${p.name}.woff2`}) format("woff2");unicode-range:${p.range}}`; }).join("");
/* Whatever anybody typed goes through esc(). Should something ever slip through, this page still runs nothing but its own two scripts, and talks to nobody but the app */
const RULES = `default-src 'none'; script-src ${HASHES.map((h) => `'${h}'`).join(" ")}; style-src 'unsafe-inline'; img-src 'self' data:; font-src 'self' data:; connect-src 'self'; manifest-src 'self'; worker-src 'self'; form-action 'none'; base-uri 'none'`;
const attr = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const doc = (head, at, text, root, name = "", end = "", off = null) => `<!DOCTYPE html>
<html lang="en"${at && ` data-at="${at}"`}${off === null ? "" : ` data-off="${off}"`}>
<head>
<meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${RULES}">
${/name="viewport"/.test(head) ? "" : '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">'}<meta name="color-scheme" content="light dark"><meta name="theme-color" content="#ffffff" media="(prefers-color-scheme: light)"><meta name="theme-color" content="#110f1e" media="(prefers-color-scheme: dark)"><meta name="robots" content="noindex, nofollow"><meta name="referrer" content="no-referrer"><meta name="format-detection" content="telephone=no, date=no, address=no, email=no"><meta name="mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-status-bar-style" content="default">${name && `<meta name="apple-mobile-web-app-title" content="${attr(name)}">`}
${head}
<style>${lettersFor(text)}${CSS}</style>
${end ? "<noscript><style>.h-foot,.h-tick{display:none!important}.wait #root{visibility:visible}</style></noscript>" : ""}${at ? `<script>${FIRST}</script>\n` : ""}</head>
<body><div id="root">${root}</div>${end}</body>
</html>
`;
const known = (zone) => { try { return !!zone && !!new Intl.DateTimeFormat("en", { timeZone: zone }); } catch { return false; } };
/* how many minutes that clock is ahead of the world's, so the phone can tell at once whether the guess was right */
const ahead = (d, zone) => { const [day, m] = HERS.there(d, zone); return Date.parse(day) / 6e4 + m - Math.floor(d / 6e4); };
const screen = (sheet, head = "", { rev = null, zone = null, guess = "", worker = null, now, today, shift = 0 } = {}) => {
  const d = new Date(Date.now() + shift), here = known(zone) ? zone : known(guess) ? guess : "Europe/Dublin", o = { now: now === undefined ? HERS.minute(sheet, d, here) : now, today: today || HERS.today(d, here), how: { keeps: !!worker } }, at = shift || now !== undefined ? "still" : Math.floor(Date.now() / 6e4), slim = (x) => Object.fromEntries(Object.entries(x).filter(([k, v]) => v !== null && v !== "" && v !== false && k !== "usual")), data = JSON.stringify({ sheet: { ...sheet, list: sheet.list.map(slim) }, rev, zone, made: Date.now(), ...(worker && { worker }), ...(shift && { shift }) }).replace(/[<>&\u2028\u2029]/g, (c) => "\\u" + c.charCodeAt(0).toString(16).padStart(4, "0"));
  return doc(head, at, JSON.stringify(sheet), HERS.draw(sheet, o), sheet.title, `<script type="application/json" id="sheet">${data}</script><script>${SCRIPT}</script>`, at === "still" || known(zone) ? null : ahead(d, here));
};
return { screen, sorry: (why, head = "") => doc(head, why === "gone" ? why : "", "", goneEl(why)), css: LOOK, draw: HERS.draw, worker: WORKER };
