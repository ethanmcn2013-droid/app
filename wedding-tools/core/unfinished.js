/* === unfinished ===
   The weddings nobody has finished, for the menu of the demo and for every check that opens weddings by name (?w=nodate): most weddings in the app are one of these for months.
     nodate    they don't know the day, and nothing that hangs on it          nonames   "The Murphy wedding": it is called something, and that isn't two names          noplace   no venue, no town, no times
     bare      nothing at all is known, and nobody is on the list             markup    everything a person can type is code, quotes, or letters from right to left
   Not in the menu, only for the checks: host, where nobody has named the wedding and all we know is who opened it, and blank, which is Mara and Finn's whole list with nothing known about the day */
{
const NOBODY = { couple: ["", ""], called: null, host: null }, NOWHERE = { place: "", where: "", at: "", eveningAt: "", seats: null }, UNDATED = { day: null, replyBy: null, finalBy: null, at: "", eveningAt: "" };
const known = (W, day) => settle({ ...W, day: { ...W.day, ...day } });
/* Words that do harm where they are read as code: in a page, in an attribute, in a script, in a file for a spreadsheet, in a link, in the presses of these tools ("open:h12|p3"), and in the search. And names from right to left,
   with the joining signs that belong to them. All of it is as clean() would keep it, or no change would ever be taken after it. If one of them runs, the page says so in a window of its own */
const HARM = ["<b>Tom</b>", "\"><img src=x onerror=alert(1)>", "'-alert(1)-'", "</script><script>alert(1)</script>", "${alert(1)}", "`Tom`", "=HYPERLINK(\"http://x.example\",\"Tom\")", "+1+1", "-2+3", "@SUM(1+1)", "&lt;b&gt;Tom&amp;", "a|b:c", "javascript:alert(1)", "\\u003cb\\u003e",
  "%3Cb%3E&text=x#y?z", "مريم الزهراء", "דוד בן־גוריון", "می‌خواهم", "👩‍👩‍👧", "' onfocus=alert(1) autofocus x='", "<svg/onload=alert(1)>", "]]><!--", "\"]{}*#x>.y,", "Æ\u0301\u0302\u0303gir", "constructor", "__proto__", "</textarea><b>", "</style><style>*{display:none}", "url(javascript:alert(1))", "O'Brien & <Sons>", "null", "undefined", "NaN", "0", "\u2060Tom\u2060", "x\u00ady", "髪とメイク", "{{7*7}}", "$1 $& $`", "C:\\temp\\new"];
const coded = (W) => {
  let n = 0; const word = (most = 60) => { for (;;) { const t = HARM[n++ % HARM.length]; if ([...t].length <= most) return t; } }, put = (o, keys, most) => { for (const k of keys) if (o[k]) o[k] = word(most); }, X = copy({ ...W, people: { ...W.people }, day: { ...W.day } }), { day, people, money, room } = X;
  day.couple = [HARM[0], HARM[1]]; Object.assign(day, { place: HARM[3], where: HARM[1], at: HARM[2], eveningAt: HARM[19] });
  for (const h of [...people.households, ...people.off.map((o) => o.h)]) {
    for (const p of h.people) { if (p.first) { p.first = word(); if (p.last) p.last = word(); } put(p, ["allergy", "needs"], 120); if (p.short) p.short = word(40); }
    h.name = `${word()} ${word()}`; put(h, ["group"]); h.note = h.note && word(300); h.ours = h.ours && word(600); if (h.email) h.email = `${word().replace(/\s/g, "")}@x.example`; if (h.phone) h.phone = word(40); if (h.address) h.address = word(200);
  }
  for (const u of people.us) if (u.allergy) u.allergy = word(120); if (people.told) { people.told.us = people.told.us.map((t) => t && word()); for (const id in people.told.food) people.told.food[id] = word(); }
  for (const c of money.costs) { c.name = word(); delete c.usual; put(c, ["who", "note", "email", "phone"]); for (const p of c.pays) p.label = word(40); for (const q of c.quotes || []) put(q, ["who", "note"]); }
  for (const p of money.people) if (p.id !== "us") put(p, ["name", "for"]);
  for (const t of room.tables) if (t.id !== "top") t.name = word(24);
  return settle(X);
};
Object.assign(ALL, {
  nodate: () => known(ALL.mara(), UNDATED), nonames: () => known(ALL.mara(), { ...NOBODY, called: "The Murphy wedding" }), noplace: () => known(ALL.mara(), NOWHERE),
  bare: () => { const W = known(ALL.empty(), { ...NOBODY, ...UNDATED, ...NOWHERE }); return { ...W, room: { ...W.room, tables: [] } }; },
  markup: () => coded(ALL.mara()),
  host: () => known(ALL.mara(), { ...NOBODY, host: "Orla" }), blank: () => known(ALL.mara(), { ...NOBODY, ...UNDATED, ...NOWHERE }),
});
MENU.push(["nodate", "No date yet"], ["nonames", "The Murphy wedding"], ["noplace", "No venue yet"], ["bare", "Nothing known yet"], ["markup", "Code in every field"]);
}
