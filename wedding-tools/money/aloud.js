/* ===== what is said while something is typed =====
   Beside a field stands what it will do, and why it can't be. Whoever has the page read to them hears it as well: one line is always there (aloudEl), and after every drawing it gets the words of whatever has data-says. A field that has been refused points at that line (aria-describedby).
   A line that comes into the page together with its words is often not read at all. That is why none of them is a status of its own.
     data-says=""                 its own words are said, without the buttons in it          data-says="A number, like 1200"     these are said, and nothing stands there
     again1()                     Enter on what can't be: the same reason once more
   It waits until their fingers rest for half a second, or every letter would have an answer of its own. Enter is answered at once */
let twice1 = false; const aloudEl = `<p class="vh" id="why" data-k="why" role="status" data-keep></p>`;
const wordsOf1 = (e) => [...e.childNodes].map((n) => (n.nodeType === 3 ? n.data : n.nodeType !== 1 || n.matches("button, [aria-hidden]") ? "" : n.childElementCount ? wordsOf1(n) : n.textContent)).join(" ");
let next1 = "", rests1 = 0; const sayAloud = (now) => {
  const t = $$("[data-says]").map((x) => x.dataset.says || wordsOf1(x)).join(" ").replace(/\s+/g, " ").replace(/ ([.,])/g, "$1").trim(), say = t && twice1 ? t + "\u00a0" : t, put = () => { const e = $('[data-k="why"]'); if (e && e.textContent !== next1) e.textContent = next1; };
  if (say === next1 && now !== true) return; next1 = say; clearTimeout(rests1); if (now === true || !say) put(); else rests1 = setTimeout(put, 500);
};
const again1 = () => { twice1 = !twice1; sayAloud(true); }; AFTER.push(sayAloud);
