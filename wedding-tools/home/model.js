/* === model ===
   What Home says about a wedding: the large number, what is next, the things in the picture, their photo and the four figures. Nothing about the screen, no clock and nothing by chance: the day is W.day.today.
     HomeModel.of(W, home, { to, pressed })   the view. W: the wedding. home: what only the server knows, the tasks and the Timeline's moments (HomeFirst in src/lib/home/picture.ts). to(page): the wedding's own address of a page.
                                              pressed: how many things were settled in this visit
   Every figure is the tools' own (CORE.rules), and nothing is counted a second time here. A thing only stands there when it is in Money or on the board. Whose something is, is only said of somebody else when it is theirs alone, and nobody is ever told off:
   what is late says "It was for Monday". All of it is plain text as they typed it, never made safe for a page: whoever puts it on one does that */
const HomeModel = (() => {
  const { guests: G, money: M } = CORE.rules, WEEK = 7, SOON = 14, MOST = 11;

  /* ---------- days in words ---------- */
  const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"], DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  const at = (iso) => new Date(`${iso}T00:00:00Z`), far = (from, to) => Math.round((at(to) - at(from)) / 864e5), weekday = (iso) => DAYS[at(iso).getUTCDay()];
  const date = (iso, today) => `${at(iso).getUTCDate()}\u00a0${MONTHS[at(iso).getUTCMonth()]}${Math.abs(far(today, iso)) > 335 ? `\u00a0${iso.slice(0, 4)}` : ""}`; // the year only when it isn't plain, as in the tools
  /* "tomorrow", "by Monday", "by 24 July", and for what has passed "was for Monday" */
  const near = (iso, today) => { const n = far(today, iso); return n === 0 ? "today" : n === 1 ? "tomorrow" : n === -1 ? "yesterday" : n > 1 && n < WEEK || n < 0 && n > -WEEK ? weekday(iso) : date(iso, today); };
  const by = (iso, today) => { const n = far(today, iso); return n < 0 ? `was for ${near(iso, today)}` : n < 2 ? near(iso, today) : `by ${near(iso, today)}`; };
  const within = (iso, today) => { const n = far(today, iso); return n < 2 && n > -2 ? near(iso, today) : n > 0 ? (n < WEEK ? `on ${weekday(iso)}` : `in ${n} days`) : date(iso, today); };
  const doneOn = (iso, today) => { const n = far(iso, today); return n < 1 ? "done today" : n < 2 ? "done yesterday" : `done on ${n < WEEK ? weekday(iso) : date(iso, today)}`; };
  /* "2 o'clock", "14:00", "2pm" and "half two" as a clock says it, or null when it is something else */
  const HOURS = ["twelve", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"];
  const clock = (t) => { const s = String(t || "").trim().toLowerCase(), h = (w) => (/^\d+$/.test(w) ? +w : HOURS.lastIndexOf(w)), say = (n, m) => (n >= 0 && n < 24 ? `${n % 12 || 12}:${m}` : null); let x = /^(\d{1,2})[:.h](\d{2})\b/.exec(s); if (x) return say(+x[1], x[2]); if ((x = /^half (?:past )?(\w+)/.exec(s))) return say(h(x[1]), "30"); x = /^(\d{1,2}|[a-z]+)(?:\s*(?:o.?clock|pm|am|p\.m\.|a\.m\.))?$/.exec(s); return x ? say(h(x[1]), "00") : null; };

  /* ---------- words ---------- */
  const cap = (t) => (t ? t[0].toUpperCase() + t.slice(1) : t), list = (l) => (l.length < 2 ? l.join("") : `${l.slice(0, -1).join(", ")} and ${l.at(-1)}`);
  const cut = (t, most) => { t = String(t || "").trim(); if (t.length <= most) return t; const s = t.slice(0, most), i = s.lastIndexOf(" "); return `${(i > 3 ? s.slice(0, i) : s.slice(0, -1)).replace(/(?:\s+(?:and|of|the|&|for|to|at|in|with))*[\s,;:.&-]*$/i, "")}…`; }; // after a whole word
  const VERBS = [[/^(book|reserve|hire)\b/, "It’s booked"], [/^(choose|decide|select|pick(?! up))\b/, "We’ve chosen"], [/^(send|post|email)\b/, "It’s sent"], [/^(write|draft)\b/, "It’s written"], [/^order\b(?! of)/, "It’s ordered"], [/^pay\b/, "It’s paid"], [/^(read|check|confirm|look|review)\b/, "Looks good"], [/^pack\b/, "It’s packed"], [/\bfitting$/, "It fits"], [/^thank[- ]you (cards|notes)$/, "They’re written"]];
  const lower = (t) => t.normalize("NFC").toLowerCase().replace(/’/g, "'").trim(), wordFor = (t) => (t.repeats ? "Done for now" : VERBS.find(([r]) => r.test(lower(t.title)))?.[1] || "Done");
  /* to have one: when that is done, the thing is booked */
  const GETS = /^(book|reserve|hire|find|get|choose|pick(?! up)|decide|select|shortlist|compare|look for|search for|order(?! of)|buy|sort|arrange|organise|organize)\b/;
  /* a title inside a sentence: "find two bakers". A name keeps its capital */
  const low = (t) => (/^(book|reserve|hire|find|get|choose|pick|decide|select|shortlist|compare|look|search|order|buy|sort|arrange|organise|organize|send|post|email|write|draft|pay|read|check|confirm|review|pack|collect|bring|take|ask|call|ring|visit|meet|make|give|tell|try|print|finish|start|set|plan|plant|pick|drop|return|order|the|a|an)\b/i.test(t) && !/^\S*[A-Z]\S*[A-Z]/.test(t) ? t[0].toLowerCase() + t.slice(1) : t);

  /* ---------- the kinds of things ----------
     From left to right as they stand. art: its drawing. small: it steps in when there is room, or when something about it is due. ready: it isn't booked, it is ready. is: the words that mean the thing itself. With any other the thing is called by that word: whoever wrote "photo booth" has no photographer yet. The words are in the order in which a thing is about them:
     with a photographer and a photo booth in Money, the camera is the photographer. In a name the longest word wins */
  const KINDS = [
    { id: "invites", is: /invit/, art: "invites", name: "Invitations", small: true, ready: true, words: "invitations|invitation|invites|invite|save the dates|save the date|stationery|evening invitations|thank you cards|thank-you cards|thank you notes|thank-you notes|thank yous|postage|stamps|rsvps|menus|place names|place cards" },
    { id: "car", is: /car|transport|limo|chauffeur/, art: "transport", name: "Car", words: "transport|wedding car|wedding cars|cars|car|vintage car|limousine|limo|chauffeur|taxi|taxis|horse and carriage|carriage" },
    { id: "coach", is: /coach/, art: "coach", name: "Coach", small: true, words: "coach|coaches|bus|buses|minibus|minibuses|shuttle" },
    { id: "flowers", is: /flower|florist|bouquet|buttonhole|centre/, art: "flowers", name: "Flowers", words: "flowers|florist|bouquet|bouquets|buttonhole|buttonholes|table flowers|church flowers|arch flowers|centrepieces|confetti|petals" },
    { id: "hair", is: /hair/, art: "scent", name: "Hair and make-up", words: "hair and make-up|hair and makeup|hair & make-up|hair & makeup|hair and make up|make-up artist|makeup artist|hairdresser|hair|make-up|makeup|make up|hair trial|make-up trial|makeup trial|beautician|beauty|nails|barber|spray tan|facial" },
    { id: "gifts", is: /gift|present|something/, art: "gift", name: "Gifts", small: true, ready: true, words: "gifts|gift|favours|favour|favors|presents|present|gift list|thank you gifts|something small for each guest" },
    { id: "cake", is: /cake|baker/, art: "cake", name: "Cake", words: "wedding cake|cake|baker|bakers|cake tasting|cake stand|cupcakes|desserts|dessert" },
    { id: "drinks", art: "champagne", name: "Drinks", small: true, words: "drinks reception|welcome drinks|drinks|open bar|bar|wine|champagne|prosecco|corkage|cocktails|beer|glass hire" },
    { id: "camera", is: /photo(?! ?booth)/, art: "photo", name: "Photographer", words: "photographer|photography|photographers|photographs|photos|photo|engagement shoot|family photos|album|prints|second photographer|photo booth|photobooth|selfie booth" },
    { id: "video", art: "cine", name: "Video", small: true, words: "videographer|videography|video|film|drone" },
    { id: "suit", art: "suit", name: "The suit", many: "The suits", ready: true, words: "suit|suits|tuxedo|tux|kilt|kilts|tailor|suit fitting|suit hire" },
    { id: "rings", art: "rings", name: "Ceremony", ready: true, words: "ceremony|celebrant|registrar|officiant|priest|church|chapel|registry office|blessing|vows|readings|reading|order of service|marriage form|marriage licence|marriage license|marriage notice|notice of marriage|notification|give notice|pre-marriage course|sacristan|vicar|rings|ring|wedding rings|engagement ring|engraving|jeweller|jewellery" },
    { id: "strings", art: "violin", name: "Ceremony music", small: true, words: "ceremony music|church music|music for the ceremony|music for the church|string quartet|quartet|strings|trio|violinist|violin|cellist|harpist|harp|organist|choir|soloist|piper|uilleann pipes" },
    { id: "outfits", is: /outfit|clothes/, art: "shoes", name: "Outfits", ready: true, words: "outfits|outfit|clothes|shoes|accessories" },
    { id: "dress", is: /dress|gown|bridal|seamstress/, art: "outfits", name: "The dress", many: "The dresses", ready: true, words: "wedding dress|dress|dresses|gown|gowns|veil|bridal|dress fitting|dressmaker|seamstress|alterations|bridesmaid dresses|bridesmaids' dresses" },
    { id: "sign", is: /sign/, art: "sign", name: "Signs", small: true, ready: true, words: "signs|sign|signage|welcome sign|guest book|guestbook" },
    { id: "rooms", art: "key", name: "Rooms", small: true, words: "rooms|room|hotel|accommodation|bridal suite|overnight|guesthouse|airbnb|b&b" },
    { id: "place", art: "venue", name: "The place", words: "venue hire|venue|venues|marquee|tent|hall|barn|castle|reception" },
    { id: "table", art: "table", name: "Dinner", words: "dinner and drinks|dinner|reception dinner|wedding dinner|food|catering|caterer|caterers|wedding breakfast|meal|meals|menu|menu wording|menu tasting|food tasting|lunch|table plan|seating plan|seating chart|tables|table hire|chair hire|linen|crockery" },
    { id: "lights", is: /decor|styl/, art: "candles", name: "Decorations", small: true, ready: true, words: "decorations|decoration|decor|styling|stylist|candles|lights|lighting|fairy lights|festoon lights|lanterns|bunting" },
    { id: "van", is: /evening food|late|afters/, art: "van", name: "Evening food", small: true, words: "evening food|late food|late night food|afters|food truck|chip van|pizza|burgers|hog roast|barbecue|bbq|ice cream|ice cream van|coffee cart|grazing table|kids' meals|children's meals|finger food" },
    { id: "dj", is: /dj|disco/, art: "turntable", name: "DJ", small: true, words: "dj|disco|silent disco|sound hire|sound system" },
    { id: "band", is: /band|music|guitar/, art: "music", name: "Band", words: "band|music|bands|wedding band|wedding bands|live music|musicians|musician|singer|trad session|trad band|trad|ceilidh|céilí|guitarist|guitar|first dance|first dance song|playlist" },
  ], KIND = Object.fromEntries(KINDS.map((k, i) => [k.id, { ...k, i }]));
  /* these say one of the words and mean something else */
  const NOT = "guest list|rehearsal dinner|dress rehearsal|dress code|flower girl|flower girls|ring bearer|page boy|hen party|stag party|engagement party|to-do list|insurance|honeymoon|honeymoon flights";
  const WORDS = [...KINDS.flatMap(({ id, words }) => words.split("|").map((w, rank) => ({ w, id, rank }))), ...NOT.split("|").map((w) => ({ w, id: null, rank: 99 }))].sort((a, b) => b.w.length - a.w.length);
  const LETTER = /\p{L}/u, has = (t, w) => { for (let i = t.indexOf(w); i >= 0; i = t.indexOf(w, i + 1)) if (!LETTER.test(t[i - 1] || "") && !LETTER.test(t[i + w.length] || "")) return true; return false; };
  /* "Bus from the hotel" is about a bus: what stands before the little word counts first */
  const find = (t) => WORDS.find(({ w }) => has(t, w)) || null, about = (t) => { const k = find(t), i = t.search(/ (?:from|to|at|for|with|in|near|by|before|after|about|on) /); return (k && i > 0 && !/ for /.test(k.w) && find(t.slice(0, i))) || k; };
  /* to ring somebody, and to sign something, is no thing */
  const seen = new Map(), read = (text) => { const t = lower(String(text || "")).replace(/^(?:ring|call|phone) (?!for\b|size|sizing|box|bearer|engraving)/, "").replace(/^sign (?=the |our |a |off |up )/, ""); if (!seen.has(t)) seen.set(t, about(t)); return seen.get(t); }, says = (id, text) => WORDS.some((x) => x.id === id && has(lower(String(text || "")), x.w));
  /* what Money calls it by itself. Then the thing has its own word, and with any other name it is called what they call it */
  const USUAL = /^(venue|venue hire|dinner|dinner and drinks|food|catering|photography|photographer|music|band|flowers|florist|outfits?|clothes|rings?|cake|wedding cake|hair and make-?up|invitations|ceremony|transport|cars?|dress|wedding dress|suits?|dj|video|videography)$/;
  /* Which things a cost is about. Nobody guesses who wears what: it is a dress, or a suit, when the name says so, and else when whoever makes it or their note does */
  const ofCost = (c) => {
    const k = read(c.name); if (!k?.id) return []; const more = `${c.who || ""} ${c.note || ""}`;
    if (["outfits", "dress", "suit"].includes(k.id)) { const l = ["dress", "suit"].filter((id) => says(id, c.name)); const m = l.length ? l : ["dress", "suit"].filter((id) => says(id, more)); return (m.length ? m : ["outfits"]).map((id) => ({ id, w: k.id === id ? k.w : "", rank: k.id === id ? k.rank : 50 })); }
    if (k.id === "band" && lower(c.name) === "music" && says("dj", c.who)) return [{ id: "dj", w: "dj", rank: 0 }]; return [k];
  };
  const ofTask = (t, place) => { const k = read(t.title); if (!k?.id) return null; const s = lower(t.title); if (k.id === "rooms" && /\bhotel\b/.test(s) && !/\brooms?\b/.test(s) && /\bhotel\b/i.test(place || "")) return "place"; /* they marry in one */ return k.id === "outfits" ? ["dress", "suit"].find((id) => says(id, t.title)) || "outfits" : k.id; };

  /* booked: agreed, with a price that stands. A guess that only has a day isn't, but one on which something is paid is */
  const isBooked = (c) => c.state === "agreed" && (!(c.about || c.open) || M.paidOut(c) > 0);
  /* "photography" inside a sentence. "Lark Studio" and "DJ" stay as they are */
  const low1 = (t) => (/\p{Lu}/u.test(t.slice(1)) ? t : t.charAt(0).toLowerCase() + t.slice(1)), colName = (t, people) => (people.some((p) => p.first && t.startsWith(p.first)) ? t : low1(t)), plusDays = (iso, n) => new Date(+at(iso) + n * 864e5).toISOString().slice(0, 10);
  /* the apostrophe that belongs into a text. What isn't one stays as it is: an address, an id */
  const RAW = new Set(["href", "id", "op", "art", "key", "thing", "large", "small", "today", "day", "phase", "state"]), nice = (x, k = "") => (RAW.has(k) ? x : typeof x === "string" ? x.replace(/'/g, "’").replace(/ {2,}/g, " ").trim() : Array.isArray(x) ? x.map((y) => nice(y)) : x && typeof x === "object" ? Object.fromEntries(Object.entries(x).map(([k, v]) => [k, nice(v, k)])) : x);
  /* Who is coming to dinner and has no chair, by name, and how many have one, with the two of them. begun: somebody besides them sits. src/server/wedding/figures.ts asks the same way */
  const seated = (W) => { const on = W.room.tables.filter((t) => t.seats.some(Boolean)), sat = new Set(on.flatMap((t) => t.seats).filter(Boolean)), two = [...sat].filter((id) => id.startsWith("couple:")).length, yes = W.people.households.flatMap((h) => (h.invited === "day" ? h.people.filter((p) => p.reply === "yes").map((p) => ({ h, p })) : [])), none = yes.filter(({ p }) => !sat.has(p.id)); return { stands: none.map(({ h, p }) => G.called(h, p)), stood: yes.length - none.length + two, begun: sat.size > two, tables: on.length }; };

  /* ---------- the view ---------- */
  const of = (W, home, { to = (page) => page, pressed = 0 } = {}) => {
    const { today, day, place = "" } = W.day, S = CORE.guestsOf(W), P = CORE.moneyOf(W), g = G.facts(S), m = M.facts(P), eu = (n) => M.fmt(n, P.cur), left = day ? far(today, day) : null, { stands, stood, begun, tables } = seated(W), openGuests = { word: "Open Guests", href: to("/guests") };
    const phase = left === null ? "nodate" : left > WEEK ? "before" : left > 0 ? "week" : left === 0 ? "day" : left >= -30 ? "after" : "past", over = phase === "after" || phase === "past", quiet = over || phase === "day";
    const looks = !home.can.tick && !home.can.date, mayPay = !looks && CORE.core.can?.edit !== false, mayTick = home.can.tick && !looks;

    /* ---------- whose it is, seen by whoever looks ---------- */
    const people = new Map(home.people.map((p) => [p.id, p])), me = home.people.find((p) => p.me) || null, first = (p) => p?.first || (p && p.couple !== null && W.day.couple?.[p.couple]) || "", couple = home.people.filter((p) => p.couple !== null);
    /* what belongs to nobody belongs to the couple. As long as neither of the two is known here, it belongs to whoever looks */ const ours = !me || me.couple !== null || !couple.length, mine = (t) => (t.who.length ? !!me && t.who.includes(me.id) : ours), both = (t) => couple.length === 2 && couple.every((p) => t.who.includes(p.id));
    const whose = (t) => { if (!t.who.length) return ""; if (both(t) && t.who.length === 2) return me && me.couple !== null ? "both" : list(couple.map(first).filter(Boolean)); const them = t.who.filter((id) => id !== me?.id).map((id) => first(people.get(id)) || "a helper"); return list([...(me && t.who.includes(me.id) ? ["you"] : []), ...new Set(them)]); };
    /* said of what is somebody else's alone, in a list: "Finn: find two bakers" */
    const named = (t) => { const w = mine(t) ? "" : whose(t); return w ? `${w}: ${low(t.title)}` : t.title; };

    /* once they are married, nobody is asked for what had to be done before */
    const gone = (t) => over && !!t.due && t.due <= day;

    /* ---------- the things: what of the wedding belongs to each ---------- */
    const board = home.tasks, costs = P.costs.filter((c) => c.state !== "cancelled"), rows = new Map(costs.map((c) => [c.id, M.rowOf(P, c)])), T = new Map(), slot = (id) => { if (!T.has(id)) T.set(id, { id, costs: [], tasks: [] }); return T.get(id); };
    const dined = costs.some((c) => ofCost(c).some((k) => k.id === "table") && isBooked(c)) || g.dayYes > 0 || over, spot = dined ? "table" : "place", same = (id) => (id === "table" || id === "place" ? spot : id); // the place, until there is a table for somebody
    for (const c of costs) for (const { id, w, rank } of ofCost(c)) slot(same(id)).costs.push({ c, w: rows.get(c.id), word: w, rank: rank + (id === same(id) ? 0 : 100) });
    for (const t of board) { const id = ofTask(t, place); if (id) slot(same(id)).tasks.push(t); }
    slot("rings"); slot(spot); const dues = M.duePays(P).filter((x) => x.due), due = (t) => (t.due ? t.due + (t.at || "") : "9");
    for (const x of T.values()) {
      const k = KIND[x.id]; x.costs.sort((a, b) => a.rank - b.rank); x.open = x.tasks.filter((t) => !t.done && !gone(t)).sort((a, b) => (due(a) < due(b) ? -1 : due(a) > due(b) ? 1 : 0)); x.main = x.costs[0] || null; x.bills = dues.filter((d) => x.costs.some(({ c }) => c === d.c)); x.k = k;
      /* booked, or paid. A cost without any price says nothing about that: then it is the board that knows, as it does without a cost. The rings are the ceremony, and the place has a name before it has a price */
      const known = x.main && (!x.main.w.noPrice || isBooked(x.main.c)); x.booked = known ? isBooked(x.main.c) : x.tasks.length ? !x.open.length : x.id === "rings" ? !x.main : x.id === "place" || x.id === "table" ? !!place && !x.main : false; if (quiet) x.booked = phase === "day" || !x.open.length;
    }

    /* ---------- what is next, for whoever looks ---------- */
    const thingOf = (id) => (id && T.has(same(id)) ? same(id) : null), taskThing = (t) => thingOf(ofTask(t, place)), costThing = (c) => thingOf(ofCost(c)[0]?.id), task = (t) => to(`/tasks/${encodeURIComponent(t.id)}`), cost = (c) => to(`/money?cost=${encodeURIComponent(c.id)}`);
    const offers = (x, t) => { const c = x?.main; if (!mayPay || !c || isBooked(c.c) || c.w.quotes.length < 2 || c.w.quotes.length > 3) return null;
      return c.w.quotes.map((q) => { const n = m.budget == null ? null : m.budget - (m.cost - c.w.counts + q.amount); return { id: q.id, name: q.who, price: eu(q.amount), note: String(q.note || "").trim().replace(/\.$/, ""), leaves: n === null ? "" : n < 0 ? `${eu(-n)} over` : `leaves ${eu(n - Math.min(n, m.aside))}`, thing: x.id, op: ["pick", c.c.id, q.id, t && mayTick ? t.id : null] }; }); };
    /* one press that books it: the price stands, and the task to find one is done */
    const booking = (x, t) => { const c = x?.main; if (!mayPay || !c || isBooked(c.c) || c.w.noPrice || c.w.quotes.length > 1) return null; const own = t || x.open.find((t) => GETS.test(lower(t.title))); return { word: "It’s booked", op: ["book", c.c.id, own && mayTick ? own.id : null] }; };
    const ticking = (t) => (mayTick ? { word: wordFor(t), op: ["tick", t.id] } : null), paying = (d, word) => (mayPay ? { word, op: ["pay", d.c.id, d.p.id] } : null);
    const notes = (t) => { const l = String(t.note || "").split(/\r?\n/).map((s) => s.replace(/^\s*(?:[-*•]|\d+[.)])\s+/, "").trim()).filter(Boolean), one = l.length && (l.length === 1 || /[.!?:]$/.test(l[0])) ? l.shift() : ""; const how = [both(t) && me?.couple !== null ? `You and ${first(couple.find((p) => !p.me))}` : t.who.length > 1 ? cap(whose(t)) : "", t.at ? `${both(t) || t.who.length > 1 ? "at" : "At"} ${clock(t.at) || t.at}` : ""].filter(Boolean).join(", "); return { line: one ? cut(one, 140) : how && `${how}.`, list: l.slice(0, 4).map((s) => cut(s, 90)) }; };
    const ways = [];
    if (phase !== "day") {
      board.forEach((t, i) => { if (t.done || t.milestone || !t.due || far(today, t.due) > WEEK || !mine(t) || gone(t)) return; const id = taskThing(t), x = T.get(id), choices = offers(x, t);
        ways.push({ iso: t.due, rank: choices ? 0 : 1, i, t, x, make: () => ({ key: `task:${t.id}`, thing: id, title: t.title, ...notes(t), choices, do: choices ? null : (/^(book|reserve|hire)\b/.test(lower(t.title)) && booking(x, t)) || ticking(t), more: { word: "Open the task", href: task(t) } }) }); });
      dues.forEach((d, i) => { if (d.days > WEEK || !(ours || mayPay)) return; const id = costThing(d.c), w = rows.get(d.c.id); ways.push({ iso: d.due, rank: 2, i, d, x: T.get(id), make: () => ({ key: `pay:${d.p.id}`, thing: id, title: `${eu(d.amount)} to ${cut(d.c.who || d.c.name, 30)}`, line: `For ${low1(d.c.name)}${w.counts !== d.amount ? `, ${eu(w.counts)} in all` : ""}.`, list: [], choices: null, do: paying(d, "We’ve paid this"), more: { word: "Open Money", href: cost(d.c) } }) }); });
      /* what no task says, and the tools know. Late answers wait until everything with a day of its own is through: they can take weeks */
      const put = (iso, rank, key, title, line, more, thing = thingOf("table")) => ways.push({ iso, rank, i: 0, x: T.get(thing), make: () => ({ key, thing, title, line, list: [], choices: null, do: null, more }) }), wait = plusDays(today, WEEK);
      if (!over && (ours || !looks)) {
        const told = W.people.told?.final ? W.people.told : null, venue = place || "the venue", open = g.dayGuests ? g.dayWaiting + g.dayNotInvited : g.waiting + g.notInvited, days = S.finalBy ? far(today, S.finalBy) : null;
        if (g.waiting && S.replyBy && S.replyBy < today) put(wait, 3, "replies", `${g.waiting} still to answer`, `Answers were for ${near(S.replyBy, today)}.`, openGuests);
        if (!told && days !== null && days <= WEEK && g.guests) put(S.finalBy, 4, "number", `Give ${venue} your final number`, open ? `${g.dinnerNow} for dinner so far, ${open} still to answer.` : `${g.dinnerNow} for dinner.`, openGuests);
        if (left !== null && left <= SOON && left > 0 && stands.length) put(wait, 5, "chairs", stands.length === 1 ? `${stands[0]} needs a chair` : `${stands.length} need a chair`, stands.length > 1 && stands.length < 4 ? `${list(stands)}.` : "", { word: "Open Seating", href: to("/seating") });
      }
    }
    ways.sort((a, b) => (a.iso < b.iso ? -1 : a.iso > b.iso ? 1 : a.rank - b.rank || a.i - b.i));
    const top = ways[0] || null, dated = board.some((t) => !t.done && t.due) || dues.length > 0 || home.moments.some((x) => !x.bigDay && x.date >= today) || g.waiting > 0 && !!S.replyBy;
    let next = null;
    if (phase === "day") next = { key: "day", thing: null, when: "Today", title: "Nothing for you to do", line: "Have a beautiful day.", list: [], choices: null, do: null, more: null, soon: false };
    else if (top) { const n = far(today, top.iso), own = top.t || top.d || top.rank === 4; next = { when: !own ? "Next" : n < 0 ? `It was for ${near(top.iso, today)}` : n < 2 ? `Next, for ${near(top.iso, today)}` : `Next, by ${near(top.iso, today)}`, ...top.make(), soon: true }; }
    else if (!over && !looks && !dated && !costs.length && !board.some((t) => !t.done)) next = { key: "begin:money", thing: null, when: "To begin with", title: "Write down your first booking", line: "What is booked is drawn in the picture.", list: [], choices: null, do: null, more: { word: "Open Money", href: to("/money") }, soon: false };
    else if (!over && !looks && !dated && !g.guests) next = { key: "begin:guests", thing: null, when: "To begin with", title: "Start the guest list", line: "It takes a minute.", list: [], choices: null, do: null, more: openGuests, soon: false };

    /* ---------- the things as they are said ---------- */
    const seatsFact = () => ({ what: `${stood} ${stood === 1 ? "has" : "have"} a chair`, more: stands.length ? `${stands.length} still ${stands.length === 1 ? "needs" : "need"} one` : "everybody has one", word: "Seating", href: to("/seating") });
    const about = (x) => {
      const { k, main, open } = x, isNext = !!next && next.thing === x.id && next.key !== "day", t = isNext && top?.t ? top.t : open.find((t) => t.due) || null, bill = x.bills.find((d) => d.days <= SOON) || null, half = x.id === "table" && x.booked && !quiet && open.length > 0;
      const settled = x.booked && !half, state = phase === "day" || settled ? "settled" : isNext ? "next" : "open", card = x.id === "invites" && /thank[- ]?you/i.test((open[0] || x.tasks.at(-1) || {}).title || "") && (open.length > 0 || over);
      /* what they call it, when that is short, and the usual words are the kind's own */
      const texts = [...x.costs.flatMap(({ c }) => [c.name, c.note]), ...x.tasks.map((t) => t.title)], own = main && !USUAL.test(lower(main.c.name)) && !["dress", "suit"].some((id) => id === x.id && !/bridesmaid|groomsmen|usher/i.test(main.c.name)) && main.c.name.trim().length <= 18 && x.id !== "table" ? main.c.name.trim() : null;
      const said = [...x.costs.map((y) => y.word), ...[...open, ...x.tasks.filter((t) => t.done)].map((t) => read(t.title)?.w)], word = k.is && said.length && !said.some((w) => !w || k.is.test(w)) ? cap(said[0]) : null;
      const name = card ? "Thank-you cards" : x.id === "table" ? (g.dayYes ? `Dinner for ${g.dinnerNow}` : "Dinner") : own || word || (k.many && texts.some((s) => new RegExp(`\\b${x.id === "suit" ? "suits|kilts" : "dresses|gowns"}\\b`, "i").test(s || "")) ? k.many : k.name);
      const who = main?.c.who || (x.id === "place" || x.id === "table" ? place : ""), taskLine = (t) => { const w = whose(t), d = by(t.due, today), meet = /\b(fitting|trial|tasting|viewing|rehearsal|consultation)\b/i.exec(t.title); if (far(today, t.due) < 0) return [d, d.length > 18 ? "still open" : d]; if (t.at && meet) { const on = far(today, t.due) < 2 ? near(t.due, today) : `on ${near(t.due, today)}`; return [`${meet[1].toLowerCase()} ${on}`, on]; } const lead = x.id === "table" && mine(t) && /\bmenu\b/i.test(t.title) ? "menu" : x.id === "rings" && w === "you" ? "" : w; return [lead ? `${lead}, ${d}` : d, d]; };
      let line, short, hot = false; const billLine = () => [far(today, bill.due) < 0 ? `${eu(bill.amount)}, ${by(bill.due, today)}` : `${eu(bill.amount)} ${by(bill.due, today)}`, `${eu(bill.amount)} due`];
      if (phase !== "day" && t && isNext && top.t) { [line, short] = taskLine(t); hot = far(today, t.due) <= 3; }
      else if (phase !== "day" && bill) { [line, short] = billLine(); hot = bill.days <= 3; }
      else if (phase !== "day" && t) { [line, short] = taskLine(t); hot = far(today, t.due) <= 3; }
      else if (who && (settled || half || quiet)) { line = cut(who, 22); short = cut(who.length > 12 ? who.replace(/^The /, "") : who, 15); }
      else if (x.id === "rings" && x.booked && !main && !x.tasks.length) { const c = clock(W.day.at); line = short = c ? `at ${c}` : ""; }
      else [line, short] = settled || quiet ? (k.ready ? ["ready", "ready"] : ["booked", "booked"]) : k.ready ? ["still to come", "to come"] : ["not booked yet", "not yet"];
      /* everything the app knows about it, at most four, and each leads to where it stands */
      const fact = (what, more, word, href) => ({ what, more, word, href }), F = [];
      const fromTask = (t) => fact(cut(t.title, 44), [whose(t), t.due ? (t.at ? `${near(t.due, today)} at ${clock(t.at) || t.at}` : by(t.due, today)) : "no day yet"].filter(Boolean).join(", "), "Tasks", task(t));
      const fromCost = ({ c, w }, i) => {
        const pre = i ? `${cut(c.name, 22)}: ` : "", a = (s) => (i ? low1(s) : s), n = w.next;
        if (w.noPrice) return fact(`${pre}${a("No price yet")}`, c.who ? cut(c.who, 30) : w.paid ? `${eu(w.paid)} paid` : "nobody has it yet", "Money", cost(c));
        if (!isBooked(c)) return fact(`${pre}${a("About")} ${eu(w.counts)}`, w.quotes.length > 1 ? `${["", "", "two", "three"][w.quotes.length] || w.quotes.length} offers` : c.who ? `${cut(c.who, 30)}, not booked yet` : "nobody has it yet", "Money", cost(c));
        const paid = w.paid ? `${eu(w.paid)} paid` : "nothing paid yet", all = n && n.amount !== w.counts ? `${eu(w.counts)} in all, ${paid}` : paid;
        return !n ? fact(`${pre}${eu(w.counts)}`, w.paid >= w.counts ? "all paid" : paid, "Money", cost(c)) : fact(`${pre}${eu(n.amount)} ${n.due ? by(n.due, today) : "to pay"}`, n.due ? all : `${all}, no day yet`, "Money", cost(c));
      };
      if (x.id === "table" && g.dayYes) F.push(fact(`${g.dinnerNow} ${over ? "came" : "are coming"} to dinner`, g.dayOpen && !over ? `${g.dayOpen} still to answer` : over ? `of ${g.dayGuests + g.two} who were asked` : "everybody has answered", "Guests", to("/guests")), ...(begun ? [seatsFact()] : []));
      const money = x.costs.map(fromCost), jobs = open.map(fromTask), done = x.tasks.filter((t) => t.done && t.finished).sort((a, b) => (a.finished < b.finished ? 1 : -1))[0], when = ((l) => l.find((q) => q.date >= today) || l.at(-1))(home.moments.filter((q) => !q.bigDay && thingOf(read(q.title)?.id) === x.id));
      if (x.id === "table" || x.id === "place") F.push(...money.slice(0, jobs.length ? 1 : 2), ...jobs); else F.push(...jobs.slice(0, 2), ...money.slice(0, 2));
      if (done && F.length < 4) F.push(fact(cut(done.title, 44), doneOn(done.finished, today), "Tasks", task(done))); if (when && F.length < 4) F.push(fact(cut(when.title, 44), when.date > today && far(today, when.date) >= WEEK ? `${date(when.date, today)}, ${within(when.date, today)}` : within(when.date, today), "Timeline", to("/timeline")));
      /* the one press that belongs to it */
      const later = x.bills.find((d) => d.days < 31), choices = quiet ? null : offers(x, t && GETS.test(lower(t.title)) ? t : open.find((t) => GETS.test(lower(t.title)))), press = phase === "day" ? null : choices ? null : isNext && next.do ? next.do : (!over && booking(x)) || (open.length && ticking(open.find((t) => t.due) || open[0])) || (later && paying(later, `We’ve paid ${eu(later.amount)}`)) || null;
      return { id: x.id, art: k.art, name, line, short, hot, state, ...(half && { half: true }), facts: F.slice(0, 4), do: press, choices, say: `${name}, ${state === "settled" ? "settled" : state === "next" ? "next" : "still open"}${line ? `: ${line}` : ""}.`, x };
    };

    /* ---------- their photo: what comes next, or what they did last. The day itself only once it has been ---------- */
    const withPhoto = home.moments.filter((q) => q.photo), big = over ? withPhoto.find((q) => q.bigDay) : null, coming = withPhoto.find((q) => !q.bigDay && !q.done && q.date >= today), past = withPhoto.filter((q) => !q.bigDay && (q.done || q.date <= today)).at(-1), shown = big || coming || past || null;
    const photo = shown && { id: shown.id, ...shown.photo, name: shown.title, line: within(shown.date, today), href: to("/timeline") };

    /* ---------- which of them stand there ---------- */
    const all = [...T.values()].filter((x) => x.costs.length || x.tasks.length || x.id === "rings" || x.id === spot).filter((x) => !(big && ["car", "hair", "suit", "dress", "outfits"].includes(x.id))); // after the day these are in the photo
    const large = (x) => !x.k.small || x.id === "dj" && !T.has("band"), urgent = (x) => (next && next.thing === x.id) || x.open.some((t) => t.due && far(today, t.due) <= SOON || over) || x.bills.some((d) => d.days <= SOON), mains = all.filter(large), more = all.filter((x) => !large(x) && urgent(x)), rest = all.filter((x) => !large(x) && !urgent(x));
    const stand = [...mains, ...more, ...rest.slice(0, Math.max(0, 8 - mains.length - more.length))].slice(0, MOST).sort((a, b) => a.k.i - b.k.i), things = stand.map(about), here = new Set(things.map((t) => t.id)), shows = (id) => (here.has(id) ? id : null);
    if (next) next.thing = shows(next.thing);

    /* ---------- what comes after that, and a week with nothing in it ---------- */
    const dates = [...board.filter((t) => !t.done && t.due && t.due >= today).map((t) => ({ iso: t.due, at: t.at || "", key: `task:${t.id}`, what: cut(named(t), 60), thing: shows(taskThing(t)), href: task(t) })), ...dues.filter((d) => d.due >= today).map((d) => ({ iso: d.due, at: "", key: `pay:${d.p.id}`, what: `${eu(d.amount)} to ${cut(d.c.who || d.c.name, 30)}`, thing: shows(costThing(d.c)), href: cost(d.c) })),
      ...home.moments.filter((q) => !q.bigDay && !q.done && q.date >= today).map((q) => ({ iso: q.date, at: "", key: q.id, what: cut(q.title, 60), thing: photo?.id === q.id ? "photo" : shows(thingOf(read(q.title)?.id)), href: to("/timeline") })), ...(g.waiting && S.replyBy && S.replyBy >= today && !over ? [{ iso: S.replyBy, at: "", key: "replies", what: `${g.waiting} to answer`, thing: null, href: to("/guests") }] : [])]
      .sort((a, b) => (a.iso + (a.at || "99") < b.iso + (b.at || "99") ? -1 : a.iso + (a.at || "99") > b.iso + (b.at || "99") ? 1 : 0)), row = ({ iso, what, thing, href }) => ({ when: cap(near(iso, today)), what, thing, href });
    if (next && phase === "week" && top) { const l = dates.filter((x) => x.key !== next.key && x.iso <= day); next.dates = [...l.slice(0, 3).map(row), { when: cap(near(day, today)), what: clock(W.day.at) ? `The ceremony, at ${clock(W.day.at)}` : "The wedding day", thing: "rings", href: to("/timeline") }]; }
    let calm = null;
    if (!next) {
      const own = [...board.filter((t) => !t.done && !t.milestone && t.due && mine(t)).map((t) => t.due), ...(ours || mayPay ? dues.map((d) => d.due) : [])].filter((iso) => iso > today).sort()[0], undated = board.some((t) => !t.done && !t.due && mine(t));
      calm = !dated && !over ? { title: "Nothing has a day yet", line: "Give a task a day, and it is here when it is time.", dates: [], more: { word: "Open Tasks", href: to("/tasks") } }
        : { title: pressed > 0 ? "That’s everything for this week" : "Nothing needs you this week", line: own ? `Your next one is for ${weekday(own)}\u00a0${date(own, today)}.` : undated ? "What is left has no day yet." : board.some((t) => t.done && mine(t)) ? "Everything of yours is done." : "", dates: dates.slice(0, 4).map(row) };
    }

    /* ---------- the large number ---------- */
    const whole = day && `${weekday(day)} ${date(day, today)}`, hour = clock(W.day.at), came = g.yes ? `${g.coming} people were there` : "";
    const head = phase === "nodate" ? { big: null, words: home.can.date ? "When is the day?" : "No day yet", line: place, short: "" } : phase === "day" ? { big: hour || "Today", words: hour ? "the ceremony" : "is the day", line: place, short: place } : over ? { big: "Married", words: left === -1 ? "yesterday" : date(day, today), line: [place, came].filter(Boolean).join(", "), short: place } : { big: String(left), words: left === 1 ? "day to go" : "days to go", line: [whole, place].filter(Boolean).join(", "), short: whole };

    /* ---------- the four figures, in the tools' own numbers ---------- */
    const fig = (id, page, bigOne, words, line, news = null) => ({ id, big: bigOne, words, line, news, href: to(page) }), n = (k, one, more) => `${k} ${k === 1 ? one : more}`, paid = m.allPaid ? "everything is paid" : m.paid ? `${eu(m.paid)} is paid` : "nothing is paid yet";
    const asked = W.people.asking || g.yes + g.no + g.waiting > 0, fresh = S.looked && !quiet ? S.households.flatMap((h) => h.people.filter((p) => p.reply && h.came.some((c) => c.on > S.looked && c.said.includes(p.id))).map((p) => ({ on: h.came.at(-1).on, name: G.called(h, p) }))).sort((a, b) => (a.on < b.on ? 1 : a.on > b.on ? -1 : 0)) : []; // the same as cameSince in guests/ring.js
    const news = fresh.length ? `${fresh.length} new since ${near(S.looked, today)}: ${fresh.length < 4 ? list(fresh.map((x) => x.name)) : `${fresh.slice(0, 2).map((x) => x.name).join(", ")} and ${fresh.length - 2} more`}` : null;
    const waits = [g.waiting && `${g.waiting} ${S.replyBy && S.replyBy >= today ? `to answer by ${date(S.replyBy, today)}` : "still to answer"}`, g.notInvited && `${g.notInvited} still to invite`].filter(Boolean).join(", ");
    const guests = !g.guests ? (over ? fig("guests", "/guests", null, "No guest list", "") : fig("guests", "/guests", null, "Start the guest list", "It takes a minute")) : over ? fig("guests", "/guests", String(g.coming), "came", `${g.dinnerNow} to dinner${g.eveningYes ? `, ${g.eveningYes} in the evening` : ""}`) : !g.yes ? fig("guests", "/guests", String(g.guests), "on the list", asked && waits ? waits : "nobody is asked yet") : fig("guests", "/guests", String(g.coming), "are coming", waits || "everybody has answered", news);
    const chairs = over ? (begun ? fig("chairs", "/seating", String(stood), "had a chair", `at ${n(tables, "table", "tables")}`) : fig("chairs", "/seating", null, "No table plan", "")) : begun ? (stands.length ? fig("chairs", "/seating", String(stands.length), stands.length === 1 ? "needs a chair" : "need a chair", `${stood} ${stood === 1 ? "has" : "have"} one`) : fig("chairs", "/seating", String(stood), "have a chair", g.dayOpen ? "everybody who said yes" : "everybody at dinner")) : g.dayYes ? fig("chairs", "/seating", String(g.dinnerNow), "need a chair", "nobody has one yet") : fig("chairs", "/seating", null, "Set out the tables", "It can wait for the answers");
    const money = m.budget == null && !m.costs ? fig("money", "/money", null, "Set your budget", "Or write down what it costs") : m.budget == null ? fig("money", "/money", eu(m.cost), "so far", m.paid ? `${paid}, no budget yet` : "no budget yet") : !m.costs ? fig("money", "/money", eu(m.budget), "to spend", "nothing is written down yet") : m.over ? fig("money", "/money", eu(m.over), "over", paid) : fig("money", "/money", eu(m.leftOver), "left over", paid);
    const done = board.filter((t) => t.done).length, still = board.length - done, inColumns = home.columns.filter((c) => !c.done).map((c) => [board.filter((t) => !t.done && t.column === c.key).length, colName(c.name, home.people)]).filter(([k]) => k).map((x) => x.join(" ")).join(", ");
    const tasks = !board.length ? fig("tasks", "/tasks", null, "Write down a task", "There are none yet") : !done ? fig("tasks", "/tasks", String(still), still === 1 ? "task" : "tasks", inColumns) : fig("tasks", "/tasks", String(done), done === 1 ? "task done" : "tasks done", inColumns || "nothing left to do");

    return nice({ today, day: day || null, left, phase, canDate: !!home.can.date, can: mayTick || mayPay, head, next, calm, things: things.map(({ x, ...t }) => t), photo, foot: [guests, chairs, money, tasks] });
  };
  return { of, thingOf: (text) => read(text)?.id || null };
})();
