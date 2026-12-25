/* ===== the words they send =====
   All of it is plain text that can be pasted as it is. On the screen it goes into something with data-out: a frame round words always means that they are going to leave the house.
     message(S, h, link, voice)   for one household: an invitation in at most 42 words, anything else in 30, with the link behind them and the names of the two last. "" when nobody has to be asked.  voice: "family", "friend" or "older"
     messageKind(S, h)            "first", "moved" (they were asked for something else), "second", "later", "some" (the others have replied), "joined" (somebody is invited with them now, and they haven't heard), "now" (the reply date is over), or null
     askFoodOf(S, h, link)        to a household where everybody has said yes and not what they eat
     askName(S, h, p, link)       to whoever brings somebody with no name yet: who is it?
     voiceOf(h)                   the voice that fits their group
     linkOf(S, h)                 their own page: the address of this one when it is up, and keyFor(S, h) behind it. Never a name in it
     keyFor(S, h), byKey(S, key)  six letters and digits that stand for a household, and the household they stand for
     venueLines(S)                for the venue, line by line, [{ t, k }]: k is "open" for the line about who hasn't said what they eat, "" for an empty line.  venueWords(S): the same lines as one text
     gapOf(S)                     who and what is different from the last number the venue has, one line for each: "Tom Ryan is coming. Nut allergy." */
const { message, messageKind, voiceOf, linkOf, keyFor, byKey, venueLines, venueWords, gapOf, askName, askFoodOf } = (() => {
const spaced = (t) => plain(t).replace(/\u00a0/g, " "), shortDay = (S, iso) => spaced(dayText(iso, S)), longDayOf = (S) => `${weekday(S.day)} ${shortDay(S, S.day)}`, count = (n, one, more = one + "s") => `${n} ${n === 1 ? one : more}`;
/* In the real thing it is a random word kept with the household. Here it is worked out, so that a link still opens the same page when the demo starts again. No letter in it looks like another one */
const LETTERS = "abcdefghjkmnpqrstuvwxyz23456789", keyFor = (S, h) => { let x = 2166136261; for (const c of `${S.day} ${h.id} ${S.couple}`) x = Math.imul(x ^ c.charCodeAt(0), 16777619); let k = ""; for (let i = 0; i < 6; i++) { x = Math.imul(x ^ (x >>> 13), 1540483477) ^ i; k += LETTERS[(x >>> 7) % 31]; } return k; };
const byKey = (S, k) => S.households.find((h) => keyFor(S, h) === k) || null;
const linkOf = (S, h) => (CORE.core.links ? CORE.core.links[h.id] || "" : (CORE.core.ways?.reply || "#") + keyFor(S, h)); // links: each family's own, from the server. The sample wedding has none, and its links are worked out here
const voiceOf = (h) => /famil|cousin|relat/i.test(h.group || "") ? "family" : /neighbou?r|parents|older|mam|dad|mother|father/i.test(h.group || "") ? "older" : "friend";
const messageKind = (S, h) => {
  const open = waitingIn(h); if (!open.length || isOver(S)) return null; if (toAsk(h)) return h.sent ? "moved" : "first"; if (newOn(h).length) return "joined"; if (S.replyBy && S.today > S.replyBy) return "now";
  return open.length < h.people.length ? "some" : h.again.length || h.undated ? "later" : "second"; // nobody can ask whether the invitation came when it was word of mouth
};
const signOf = (S, h) => { const n = Couple.sign(S, h.care); return n && "\n" + n; }, // on a line of its own, so their names are never broken in two. Nobody signs it when we don't know who they are: it comes from their own phone
  hello = (h, names) => `${voiceOf(h) === "older" ? "Dear" : "Hi"} ${names}`, /* the words, where to reply, and who it is from. A person writes their name last: with the link under it the message looked as if a program had gone on after them. The link has a line of its own, so it can be pressed as a whole */ endOf = (text, link, sign) => spaced(text) + (link ? ` You can reply here:\n${link}` : "") + spaced(sign), long = (text, sign) => spaced(text + sign).split(/\s+/).length;

/* By name to the grown-ups who have not replied. When only a child or a guest is missing it goes to whoever brings them, and asks about them.
   There are longer and shorter ways to say it. The first that stays within its number of words is taken, so a long name costs a detail and never a sentence. An invitation has more room: it always says the day, the time and the place, and by when they would like to know */
const message = (S, h, link = linkOf(S, h), voice = voiceOf(h)) => {
  const kind = messageKind(S, h); if (!kind) return ""; const open = waitingIn(h), grown = open.filter((p) => p.first && !p.child), eve = h.invited === "evening", older = voice === "older", friend = voice === "friend", fresh = kind === "first" || kind === "moved";
  /* the others are told who is invited with them now, and are asked for everybody who hasn't answered */
  if (kind === "joined") {
    const new1 = newOn(h), old = h.people.filter((p) => !new1.includes(p)), to = withName(old).filter((p) => !p.child), name = (p) => (p.first ? called(h, p) : p.child ? "your child" : "a guest of yours"), n = open.length;
    return endOf(`${hello(h, list((to.length ? to : withName(old)).map((p) => called(h, p))))}, ${list(new1.map(name))} ${areWord(new1.length)} invited with you now. Can you let us know for ${n === h.people.length ? ["", "", "both of you", "all three", "all four", "all five", "all six"][n] || "all of you" : list(open.map(name))}${S.replyBy && S.today < S.replyBy ? ` by ${shortDay(S, S.replyBy)}` : ""}?`, link, signOf(S, h));
  }
  const hosts = h.people.filter((p) => p.first && !p.child && (open.some((x) => x.plusOf === p.id) || !open.some((x) => x.plusOf))), to = grown.length ? fresh ? open.filter((p) => p.first) : grown : hosts.length ? hosts : h.people.filter((p) => p.first);
  const kids = open.filter((p) => p.child && !p.first).length, guest = open.some((p) => !p.child && !p.first), third = grown.length ? "" : list([...open.filter((p) => p.first).map((p) => called(h, p)), guest ? "your guest" : "", kids ? kids > 1 ? "the children" : "your child" : ""].filter(Boolean)), several = !grown.length && open.length > 1;
  const you = list(["you", guest ? "a guest" : "", kids ? "the children" : ""].filter(Boolean)), venue = S.place || "the venue", fine = `If ${third ? "they" : "you"} can't, that's completely fine.`, by = S.replyBy && S.today < S.replyBy ? `let us know by ${shortDay(S, S.replyBy)}?` : "", ways = [];
  for (const names of [list(to.map((p) => called(h, p))), "all"]) for (const more of [2, 1, 0]) {
    const hi = `${older ? "Dear" : "Hi"} ${names}`, day = !S.day ? "" : more ? longDayOf(S) : shortDay(S, S.day), at = more > 1 && S.at && day ? `, at ${S.at}` : "", where = more && S.place ? ` at ${S.place}` : "", from = S.eveningAt ? `, from ${S.eveningAt}` : "", on = eve ? ` for the evening${day && ` on ${shortDay(S, S.day)}`}${more ? from : ""}` : day && ` on ${day}`;
    const can = third ? `${several ? "Are" : "Is"} ${third} coming${on} too?` : older ? `Will you be able to come${on}?` : friend && !eve ? `Can you make it${on}?` : `Can you come${on}?`;
    /* without a day an invitation says so, and asks whether they would like to come */
    ways.push(kind === "first" && !day ? `${hi}, ${older ? "we are" : "we're"} getting married${where}. We don't have a date yet, but ${older ? "we would love to have" : "we'd love"} ${you} ${eve ? `${older ? "with us" : "to join us"} for the evening${more ? from : ""}` : older ? "with us" : "to be there"}. ${by ? `${older ? "Will" : "Can"} you ${by.slice(0, -1)} if ${older ? "you would" : "you'd"} like to come?` : "Would you like to come?"}`
      : kind === "first" ? older ? `${hi}, we would love to have ${you} with us ${eve ? `for the evening of our wedding on ${day}${more ? from : ""}` : `at our wedding${where} on ${day}${at}`}. Will you ${by || "come?"}` : `${hi}, we're getting married${where} on ${day}${eve ? "" : at}, and we'd love ${you} ${eve ? `to join us for the evening${more ? from : ""}` : "to be there"}. Can you ${by || "come?"}`
      : kind === "moved" ? eve ? `${hi}, our numbers for dinner have changed, and we're sorry to ask. Would you come for the evening instead${day && `, on ${shortDay(S, S.day)}`}${more ? from : ""}?` : `${hi}, we'd love ${you} to be there for the whole day, and not only the evening. Can you come${on}${at}?`
      : kind === "now" ? `${hi}, ${eve ? "we're counting who will be there in the evening" : `${venue} needs our final number ${S.finalBy && S.today <= S.finalBy ? `by ${shortDay(S, S.finalBy)}` : "now"}`}. ${can} ${fine}`
      : third ? `${hi}, ${low(can)} ${fine}`
      : kind === "later" || h.again.length ? `${hi}, we'd still love to know if you can come${on}. ${fine}`
      : `${hi}, ${older ? "we hope our invitation reached you." : "did you get our invitation?"} ${can} ${fine}`);
  }
  const sign = signOf(S, h); return endOf(ways.find((t) => long(t, sign) <= (fresh ? (S.day ? 42 : 50) : 30)) || ways.at(-1), link, sign); /* that there is no date yet takes eight words more, and the place stays */
};
/* they are coming, and nobody has said what they eat. Their page asks it too */
const askFoodOf = (S, h, link = linkOf(S, h)) => {
  const open = h.people.filter((p) => p.reply === "yes" && !p.ate), to = withName(h.people.filter((p) => !p.child && p.reply === "yes")); if (h.invited !== "day" || !open.length || isOver(S)) return "";
  const them = to.length ? to : withName(h.people), venue = S.place || "the kitchen", all = [list(them.map((p) => called(h, p))), "all"].map((names) => `${hello(h, names)}, ${venue} would like to know what everybody eats${S.day ? ` on ${shortDay(S, S.day)}` : ""}. Is there anything ${h.people.length > 2 ? "any of you" : h.people.length > 1 ? "either of you" : "you"} can't eat?`), sign = signOf(S, h);
  return endOf(all.find((t) => long(t, sign) <= 34) || all[1], link, sign);
};
/* One question and why we ask. "I don't know yet" is fine on their page as well */
const askName = (S, h, p, link = linkOf(S, h)) => {
  const host = h.people.find((x) => x.id === p.plusOf) || h.people[0], hi = hello(h, called(h, host));
  return endOf(p.child ? `${hi}, what is your child called? We're writing the place cards${S.day ? ` for ${shortDay(S, S.day)}` : ""} and want to spell it right.` : `${hi}, who are you bringing ${S.day ? `on ${shortDay(S, S.day)}` : "to our wedding"}? We're writing the place cards and want to spell their name right. No hurry if you don't know yet.`, link, signOf(S, h));
};

/* ---------- for the venue ----------
   What stands on the screen is what is copied, line for line, with full names. It never holds a note, a group, a way to reach somebody, what the couple wrote for themselves, or who is kept apart */
const ALLERGY = [[/^(tree )?nuts?$/, "Nut"], [/^peanuts?$/, "Peanut"], [/^shell ?fish$/, "Shellfish"], [/^fish$/, "Fish"], [/^eggs?$/, "Egg"], [/^sesame$/, "Sesame"]];
const allergyOf = (t) => { const a = ALLERGY.find(([r]) => r.test(bare(t).toLowerCase())); return a ? `${a[1]} allergy` : isCoeliac(t) ? cap(t) : `Can't have ${bare(t)}`; };
const eaters = (S) => S.households.filter((h) => h.invited === "day").flatMap((h) => h.people.filter((p) => p.reply === "yes").map((p) => ({ h, p }))), nameIn = ({ h, p }) => inFull(h, p) + (p.child && p.first ? " (child)" : "");
const dot = (w) => w.replace(/[.\s]*$/, "."), foodLine = (p) => [p.allergy && dot(allergyOf(p.allergy)), p.diet && dot(cap(p.diet))].filter(Boolean).join(" ");
/* the two of them, as they write about themselves. Without names it is "one of us", and "both of us" where both stand side by side */
const oneOfUs = (S, i) => (Couple.apart(S) ? Couple.seats(S)[i] : "one of us"), inLine = (l) => l.join(", ").replace(/^one of us, one of us\b/, "both of us");
const gapOf = (S) => {
  const t = S.told; if (!t) return []; const now = eaters(S), then = new Set(t.ids), here = new Set(now.map((x) => x.p.id)), f = facts(S), out = [], put = (short, more = "") => out.push({ short, long: more ? `${short}. ${more}` : `${short}.` });
  for (const x of now) if (!then.has(x.p.id)) put(`${nameIn(x)} is coming`, foodLine(x.p));
  const left = S.households.flatMap((h) => h.people.filter((p) => then.has(p.id) && !here.has(p.id)).map((p) => ({ h, p }))), off = S.off.flatMap((o) => (o.told?.ids || []).map((id) => ({ h: o.h, p: o.h.people.find((p) => p.id === id) })).filter((x) => x.p && !here.has(x.p.id))), gone = f.dropped - left.length;
  for (const x of left) put(`${nameIn(x)} can't come`); if (off.length === gone) for (const x of off) put(`${nameIn(x)} isn't coming`); else if (gone) put(`${count(gone, "other guest isn't", "other guests aren't")} coming`);
  for (const x of now) if (then.has(x.p.id) && foodOf(x.p) !== (t.food[x.p.id] || "")) put(foodOf(x.p) ? `${nameIn(x)} ${isEats(x.p)}` : `${nameIn(x)} eats everything now`);
  S.us.forEach((p, i) => { if (foodOf(p) !== t.us[i]) put(foodOf(p) ? `${cap(oneOfUs(S, i))} ${isEats(p)}` : `${cap(oneOfUs(S, i))} eats everything now`); }); return out;
};
const venueLines = (S) => {
  const f = facts(S), all = allIn(f), out = [], put = (t, k) => out.push({ t: spaced(t), k }), gap = () => { if (out.at(-1)?.t) out.push({ t: "", k: "" }); }, eat = [...S.us.map((p, i) => ({ us: oneOfUs(S, i), p })), ...eaters(S)], name = (x) => x.us || nameIn(x), new1 = S.told?.final ? gapOf(S) : [];
  put(`${Couple.title(S)}${S.day ? `, ${weekday(S.day)} ${dayText(S.day)} ${S.day.slice(0, 4)}` : ""}`); if (new1.length) { gap(); put(`What has changed since ${shortDay(S, S.told.on)}:`); for (const x of new1) put(x.long); gap(); }
  put(`${f.dinnerNow} for dinner${new1.length ? (f.told === f.dinnerNow ? ", as before" : " now") : all ? ". This is our final number." : ` so far, ${f.dinnerMost} if everybody says yes`}`); put(`${count(f.dinnerAdults, "adult")}${f.dinnerChildren ? ` and ${count(f.dinnerChildren, "child", "children")}` : ""}, counting the two of us`);
  if (f.eveningMost) put(f.eveningYes ? `${f.eveningYes} more for the evening${f.eveningMost > f.eveningYes ? `, ${f.eveningMost} if everybody says yes` : ""}` : `${f.eveningMost} more for the evening, if everybody says yes`); gap();
  const by = new Map(); for (const x of eat) if (x.p.allergy) { const long = x.p.allergy.length > 28, k = long ? `${cap(name(x))}: ${x.p.allergy}` : allergyOf(x.p.allergy); by.set(k, [...(by.get(k) || []), ...(long ? [] : [name(x)])]); }
  for (const [k, l] of [...by].sort((a, b) => (isCoeliac(a[0]) ? -1 : isCoeliac(b[0]) ? 1 : 0))) put(l.length ? `${k}: ${inLine(l)}` : k); for (const d of DIETS) { const l = eat.filter((x) => x.p.diet === d); if (l.length) put(`${l.length} ${d}: ${inLine(l.map(name))}`); } gap();
  for (const x of eat) if (x.p.needs) put(`${name(x)}: ${low(x.p.needs)}`); gap(); if (f.foodOpen) put(f.foodOpen > 1 ? `We don't know yet what ${f.foodOpen} of them eat` : "We don't know yet what one of them eats", "open"); while (out.at(-1) && !out.at(-1).t) out.pop(); return out;
};
const venueWords = (S) => venueLines(S).map((x) => x.t).join("\n");
return { message, messageKind, voiceOf, linkOf, keyFor, byKey, venueLines, venueWords, gapOf, askName, askFoodOf };
})();
