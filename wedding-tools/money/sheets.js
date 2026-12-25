/* ===== what gets printed, as words and figures =====
   sheetsOf(S)       the pages there are: [{ id, name }]. "costs", "pay", and "from:<id>" for each person who helps
   sheetOf(S, id)    { title, file, about, sums: [{ label, n, big }], note, heads, parts: [{ head, sum, rows: [{ box, cells }] }], none, total }
   sheetText(S, id)  the same as plain text
   All of it can be read with no page, so the picture on the screen, the PDF and the checks can't say three different things. print.js only decides where it stands.
   A page for somebody who helps holds what they give and what it paid for, and nobody else's money. That some of it is still to come is not on it: it would read as a reminder to pay. Notes, phone numbers and quotes are never on paper. */
const { sheetsOf, sheetOf, sheetText } = (() => {
const flat = (t) => String(t).replace(/\u00a0/g, " "), eur = (S, n, about) => (about ? "about " : "") + fmt(n, S.cur), dayOn = (S, iso) => flat(withDay(S, iso)), asOf = (S) => flat(dayText(S.today, 0));
const about = (S) => `${[Couple.title(S), S.day && flat(`${weekday(S.day)} ${dayText(S.day)} ${S.day.slice(0, 4)}`), S.place].filter(Boolean).join(", ")}. As it is on ${asOf(S)}.`;
const helpers = (S) => S.people.filter((p) => !mine(S, p) && (givesOf(S, p) > 0 || usedOf(S, p.id) > 0));
const guessed = (S, n) => n ? `${eur(S, n)} of it is still a guess. Those prices say “about”.` : "", unpriced = (n) => n ? `${n === 1 ? "1 cost has" : `${n} costs have`} no price yet and can't be counted.` : ""; // what a sum can't be sure of
const called = (c, p) => { const l = payLabel(c, p); return l === "All of it" ? "" : `, ${l.toLowerCase()}`; };
const nameOf = (p) => p.name.replace(/^my\s/i, "");
const sheetsOf = (S) => [{ id: "costs", name: "What the wedding costs" }, { id: "pay", name: "What to pay, and when" }, ...helpers(S).map((p) => ({ id: `from:${p.id}`, name: `For ${nameOf(p)}` }))];
const MAKE = {
  costs: (S) => {
    const f = facts(S), rows = costsOf(S).map((c) => rowOf(S, c)), note = [guessed(S, f.guesses), unpriced(f.noPrice)];
    return { title: "What the wedding costs", file: "wedding-costs.pdf", note: note.filter(Boolean).join(" "), heads: ["Cost", "Who it's with", "Price", "Paid", "Still to pay"], none: "There are no costs yet.",
      sums: [...(f.budget == null ? [] : [{ label: "Budget", n: f.budget }]), { label: "Everything costs", n: f.cost }, ...(f.surprises ? [{ label: "For surprises", n: f.surprises }] : []), ...(f.budget == null ? [] : [f.over ? { label: "Over your budget", n: f.over, big: true } : { label: "Left over", n: f.leftOver, big: true }]), { label: "Paid", n: f.paid }, { label: "Still to pay", n: f.toPay }],
      parts: [{ rows: rows.map((r) => ({ cells: [r.name + (r.off ? " (called off)" : ""), r.who, r.noPrice ? "no price yet" : eur(S, r.price, r.about), r.paid ? eur(S, r.paid) : "", r.toPay ? eur(S, r.toPay, r.about) : r.done ? "paid in full" : ""] })) }],
      total: ["Everything", "", eur(S, f.cost), eur(S, f.paid), eur(S, f.toPay)] };
  },
  pay: (S) => {
    const f = facts(S), all = toPay(S), parts = [], row = (x) => ({ box: true, n: x.amount, cells: [x.due ? dayOn(S, x.due) : "", x.c.name + (x.p ? called(x.c, x.p) : ""), x.c.who || "", eur(S, x.amount, x.about)] });
    for (const x of all) { const m = x.due ? x.due < S.today ? "Late" : MONTHS[+x.due.slice(5, 7) - 1] + (+x.due.slice(0, 4) === yearOf(S) ? "" : " " + x.due.slice(0, 4)) : "No date yet"; if (parts.at(-1)?.head !== m) parts.push({ head: m, rows: [] }); parts.at(-1).rows.push(row(x)); }
    parts.forEach((p) => { p.sum = eur(S, total(p.rows, (r) => r.n)); }); const dated = f.dated && f.undated;
    return { title: "What to pay, and when", file: "wedding-payments.pdf", heads: ["", "By", "What", "To", "Amount"], none: f.allPaid ? "Everything is paid." : "There is nothing to pay yet.", parts, note: [guessed(S, total(all.filter((x) => x.about), (x) => x.amount)), unpriced(f.noPrice)].filter(Boolean).join(" "),
      sums: [{ label: "Still to pay", n: f.toPay, big: true }, ...(dated ? [{ label: "With a date", n: f.dated }, { label: "No date yet", n: f.undated }] : []), { label: "Paid already", n: f.paid }], total: all.length ? ["", "Everything", "", "", eur(S, f.toPay)] : null };
  },
  from: (S, id) => {
    const p = personBy(S, id), used = usedOf(S, id), rows = S.costs.flatMap((c) => paidPays(c).flatMap((q) => q.parts.filter((x) => x.from === id && x.amount > 0).map((x) => ({ c, q, n: x.amount })))).sort((a, b) => a.q.paid < b.q.paid ? -1 : 1);
    const back = total(S.costs.filter((c) => c.refunded), (c) => total((c.backTo || []).filter((x) => x.from === id), (x) => x.amount));
    return { title: `For ${nameOf(p)}`, file: `for-${nameOf(p).toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "family"}.pdf`, heads: ["Paid on", "What", "To", "Amount"], none: "Nothing has been paid from it yet.",
      sums: [{ label: "Towards the wedding", n: Math.max(givesOf(S, p), used), big: true }, { label: "Paid from it", n: used }],
      parts: rows.length ? [{ rows: rows.map((x) => ({ cells: [dayOn(S, x.q.paid), x.c.name + called(x.c, x.q), x.c.who || "", eur(S, x.n)] })) }, ...(back ? [{ rows: [{ cells: ["", "Money that came back", "", `−${eur(S, back)}`] }] }] : [])] : [], total: rows.length ? ["Paid from it", "", "", eur(S, used)] : null };
  },
};
const sheetOf = (S, id) => { const [k, p] = id.split(":"), s = MAKE[k](S, p); return { id: k, about: about(S), note: "", ...s, foot: `${Couple.title(S)}, ${asOf(S)} ${S.today.slice(0, 4)}`, sums: s.sums.map((x) => ({ ...x, text: eur(S, x.n) })) }; };
const sheetText = (S, id) => { const s = sheetOf(S, id), line = (c) => c.filter(Boolean).join("  "); return [s.title, s.about, "", ...s.sums.map((x) => `${x.label}: ${x.text}`), s.note, "", ...(s.parts.length ? s.parts.flatMap((p) => [p.head ? `${p.head}: ${p.sum}` : "", ...p.rows.map((r) => (r.box ? "[ ] " : "") + line(r.cells)), ""]) : [s.none]), s.total ? line(s.total) : ""].join("\n").replace(/\n{3,}/g, "\n\n").trim(); };
return { sheetsOf, sheetOf, sheetText };
})();
