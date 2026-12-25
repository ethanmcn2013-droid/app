/* ===== what belongs to one person, not to the plan =====
   Words they copied and have not said they sent. Mara copies them on the laptop and goes to her phone. When she comes back the page still asks whether they went out.
   Kept in the browser under a key of its own. It is never a step of Undo, never travels with the plan, and starts again with another wedding. In the real app it belongs to whoever is signed in.
   And the names they were typing and had not added yet, with what they wrote beside them.
     Mine.typed { add: text, named: { line: words } } or null      Mine.type({ add, named })
     Mine.copied { household id | "venue": date }      Mine.copy(id)      Mine.uncopy(id)      Mine.start(wedding from the address, or null) after Store.start
     Mine.asked { household id: date }      Mine.ask(id)      whom they asked what they eat. The plan has no word for that, and without it the next evening starts with the same family again */
const Mine = (() => {
  const KEY = "guests-v2-mine-1"; let m = null, was = null, lent = false; // lent: a wedding from the address, which is not kept before something is changed in it. Until then this is not kept either, or it would be read with an older plan
  const fresh = () => ({ name: Store.name, copied: {}, asked: {}, typed: null }), asTyped = (t) => (typeof t?.add === "string" && t.add.trim() ? { add: t.add.slice(0, 2e4), named: Object.fromEntries(Object.entries(t.named || {}).filter(([, v]) => typeof v === "string")) } : null), put = () => { if (!lent) try { localStorage.setItem(KEY, JSON.stringify(m)); } catch {} }; // with no room, or no storage at all, it lasts as long as the page is open
  const read = () => { let o = null; try { o = JSON.parse(localStorage.getItem(KEY)); } catch {} const days = (l) => Object.fromEntries(Object.entries(l || {}).filter(([, d]) => isDate(d))); return o?.name === Store.name ? { name: o.name, copied: days(o.copied), asked: days(o.asked), typed: asTyped(o.typed) } : fresh(); };
  const stands = (S, id) => { const h = id === "venue" ? S : houseBy(S, id); return h && JSON.stringify(id === "venue" ? S.told : [h.sent, h.again, h.sentFor, h.invited, h.people.map((p) => p.reply)]); };
  Store.on((S, why) => {
    if (!m) return; const P = was, late = lent, n = Object.keys(m.copied).length; was = S; lent = false; if (why.kind === "load" || m.name !== Store.name) { m = fresh(); return put(); }
    /* they said that they sent it, or a reply came in: then nobody has to ask whether it was sent */
    for (const id in m.copied) if (stands(S, id) !== stands(P, id)) delete m.copied[id]; if (late || Object.keys(m.copied).length !== n) put();
  });
  try { addEventListener("storage", (e) => { if (e.key === KEY && m) m = read(); }); } catch {}
  return { get copied() { return m?.copied || {}; }, get asked() { return m?.asked || {}; }, ask: (id) => { m.asked[id] = Store.S.today; put(); }, get typed() { return m?.typed || null; }, type: (t) => { if (m) { m.typed = asTyped(t); put(); } }, start: (w) => { was = Store.S; lent = !!w; m = w ? fresh() : read(); put(); }, copy: (id) => { m.copied[id] = Store.S.today; put(); }, uncopy: (id) => { delete m.copied[id]; put(); } };
})();
