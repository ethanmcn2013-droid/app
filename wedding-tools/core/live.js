/* === live ===
   An answer from another device. Only inside a claude.ai page. A guest presses yes on a phone, and the light comes on on the laptop.
   The guest's page puts what its household said today in one shared place, answers/<wedding>-<household>. Wherever the couple's own screens are open it is taken from there, and goes into the wedding the same way as if it
   had been sent here. It belongs to the wedding and not to Guests: dinner and a chair change at once, also for somebody who is in Money or in Seating just then.
   Each answer is taken once in each browser: Undo holds, and a wedding that starts again stays as it began. When the shared place can't be reached nothing is said and nothing waits. The demo is then what it is without it.
     live.page(f)   Guests says whether a guest's own page is open here: { open, peek }. peek: one of the couple is only looking at it */
const live = (() => {
  const KEY = "signal-wedding-live", me = crypto.getRandomValues(new Uint32Array(2)).join("-"), LATELY = 15 * 60e3, is = (o) => !!o && typeof o === "object" && !Array.isArray(o), obj = (o) => (is(o) ? o : {});
  let db = null, there = new Map(), held = false, busy = false, kept = null, page = () => ({}); const out = new Map(); // there: what lies in the shared place.  held: something came while nobody could see it.  out: what still has to go
  /* which answers this browser has had: { "mara-h15": id }. null: it was never here before */
  const had = () => { try { const o = JSON.parse(localStorage.getItem(KEY)); if (is(o)) return o; } catch {} return kept; };
  const keep = (o) => { kept = o; try { localStorage.setItem(KEY, JSON.stringify(o)); } catch {} };

  /* what they said today from their page, as it stands now. Not what the couple wrote down themselves, which may be older here than on the other device */
  const said = (today, h) => {
    const l = h.came.filter((c) => c.on === today), a = { answers: {}, diets: {}, allergies: {}, needs: {}, names: {} }, of = (k, p) => l.some((c) => c[k].includes(p.id));
    for (const p of h.people) { if (of("said", p) && p.reply) a.answers[p.id] = p.reply; if (of("food", p)) { a.diets[p.id] = p.diet; a.allergies[p.id] = p.allergy; } if (of("needs", p)) a.needs[p.id] = p.needs; if (of("named", p) && p.first) a.names[p.id] = { first: p.first, last: p.last }; }
    if (l.some((c) => c.note)) a.note = h.note; return a;
  };
  /* one at a time, and of each household only the newest */
  const send = async () => {
    if (busy || !db) return; busy = true;
    while (out.size) { const [k, x] = out.entries().next().value; out.delete(k); for (let n = 0; n < 3 && !out.has(k); n++) try { await db.doc("answers/" + k).set(x); break; } catch { await new Promise((r) => setTimeout(r, 1500 * (n + 1))); } }
    busy = false;
  };
  const take = () => {
    if (!there.size || !Core.W) return; if (page().open || document.hidden) { held = true; return; } held = false; const first = !had(); let o = { ...had() };
    for (const [k, x] of there) {
      if (x.wedding !== Core.name || o[k] === x.id) continue; const a = obj(x.answer); let r = "";
      /* it counts as taken when it is in. Somebody who isn't in any version of the list yet may still come back to it. One that can't be read is not tried for ever */
      if (x.by !== me && !(first && Date.now() - x.at > LATELY)) try { r = Core.arrived(x.house, { answers: obj(a.answers), diets: obj(a.diets), allergies: obj(a.allergies), needs: obj(a.needs), names: obj(a.names), ...((typeof a.note === "string" || a.note === null) && { note: a.note }) }); } catch {}
      if (r !== null) keep(o = { ...o, [k]: x.id });
    }
    if (first) keep(o);
  };
  if (window.claude?.use) {
    Core.on((why) => {
      if (why.kind === "load") { const o = { ...had() }; for (const [k, x] of there) o[k] = x.id; return keep(o); }
      if (why.load || why.kind === "undo" || why.kind === "redo") return void setTimeout(take); if (why.kind !== "do" || why.op !== "send" || page().peek) return;
      const h = Core.W.people.households.find((h) => h.id === why.a[0]); if (!h) return; out.set(`${Core.name}-${h.id}`, { v: 1, wedding: Core.name, house: h.id, id: crypto.getRandomValues(new Uint32Array(2)).join("-"), by: me, at: Date.now(), answer: said(Core.W.day.today, h) }); send();
    });
    const soon = () => { if (held) setTimeout(take, 300); }; for (const e of ["click", "popstate", "hashchange", "focus"]) addEventListener(e, soon); document.addEventListener("visibilitychange", soon);
    new Promise((ok) => ok(window.claude.use("db"))).then((d) => {
      if (!d) return; db = d; send();
      d.collection("answers").onSnapshot((snap) => { const now = new Map(); for (const q of snap.docs || []) { const x = q.data(); if (is(x) && x.v === 1 && [x.wedding, x.house, x.id, x.by].every((s) => typeof s === "string" && s.length < 80) && Number.isFinite(x.at)) now.set(`${x.wedding}-${x.house}`, x); } there = now; take(); }, () => 0);
    }).catch(() => 0);
  }
  return { page: (f) => { page = f; } };
})();
