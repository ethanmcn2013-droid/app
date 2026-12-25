/* ===== what is said while something is typed =====
   Beside a field stands how the words in it were understood, and why something can't be. Whoever has the page read to them hears it as well: one line is always there (aloudEl), and after every drawing it gets the words of whatever has data-says.
   A line that comes into the page together with its words is often not read at all. That is why none of them is a status of its own.
     data-says=""          its own words are said          data-says="3 found. Enter takes Holly Brennan."     these are said instead of what stands there
     again1()              Enter, and nothing was to be done: the same words once more
   It waits until their fingers rest for half a second, or every letter would have an answer of its own. Enter is answered at once
     UI.api                which of those who are found has the light, for "Not beside" */
Object.assign(UI, { api: 0 });
let twice1 = false; const aloudEl = `<p class="sr" data-k="aloud" role="status" data-keep></p>`;
let next1 = "", rests1 = 0; const sayAloud = (now) => {
  const t = $$("[data-says]").map((x) => x.dataset.says || x.textContent).join(" ").replace(/\s+/g, " ").trim(), say = t && twice1 ? t + "\u00a0" : t, put = () => { const e = field("aloud"); if (e && e.textContent !== next1) e.textContent = next1; };
  if (say === next1 && now !== true) return; next1 = say; clearTimeout(rests1); if (now === true || !say) put(); else rests1 = setTimeout(put, 500);
};
const again1 = () => { twice1 = !twice1; sayAloud(true); }; AFTER.push(sayAloud);

/* the names in Add guests, in one sentence */
const typedSay = (S) => {
  const rows = rowsNow(S), go = rows.filter(goesIn), held = rows.filter((r) => !asks(r) && heldBack(r)), open = rows.filter(asks), n = total(go, (r) => r.people.length); if (!rows.length) return UI.add?.trim() ? "It needs a name." : "";
  if (rows.length === 1) { const [r] = rows, who = asLine(S, r).who.join(""); return asks(r) ? `${r.typed}. ${r.ask === "kids" ? "How many children, or their names?" : "Who is that, by name?"} Enter goes there.` : r.us ? "You two are on it already." : held.length ? `${list(r.same)} ${areWord(r.same.length)} on the list already.` : `${who}${n > 1 ? `, ${n} people` : ""}. Enter adds them.`; }
  return [go.length && `${count(n, "person", "people")}. Enter adds them.`, held.length && `${held.length} ${areWord(held.length)} on the list already.`, open.length && `${open.length} without ${open.length > 1 ? "names" : "a name"} yet.`].filter(Boolean).join(" ");
};
/* "Not beside": as in Find the first one has the light, and up and down move it */
const apartFor = (id) => (UI.apv.trim() ? couldPart(Store.S, id, UI.apv, 5) : []), apartSay = (l) => { const x = l[Math.min(UI.api, 3)]; return !UI.apv.trim() ? "" : x ? `${l.length > 4 ? "More than 4" : l.length} found. Enter takes ${inFull(x.h, x.p)}.` : "Nobody found who is coming to dinner."; };
addEventListener("keydown", (e) => {
  const d = { ArrowDown: 1, ArrowUp: -1 }[e.key], n = d && e.target.dataset?.type === "apart" && !e.isComposing ? Math.min(4, apartFor(UI.fix.slice(3)).length) : 0; if (!n) return;
  e.preventDefault(); UI.api = Math.max(0, Math.min(n - 1, UI.api + d)); draw({ plain: true });
}, true);
