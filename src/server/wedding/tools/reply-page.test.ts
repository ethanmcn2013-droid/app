import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { gzipSync } from "node:zlib";
import { makeReply, type GuestPerson, type GuestPlan, type GuestSay } from "@wedding-tools/made/reply";
import * as build from "../../../../wedding-tools/reply/build.mjs";
import { coupleOf } from "../../../lib/wedding/couple";
import type { Family } from "./answer";
import { guestPlan, readSay } from "./reply";
import { guestHead } from "./reply-head";

/**
 * The page a guest opens: what leaves the server, what comes in, and what it
 * says when little is known of the wedding. No database here, see
 * reply.contract.test.ts for that.
 *
 * Run with: node --import tsx --import ./src/test/register-server-only.mjs --import ./wedding-tools/reply/ready.mjs --test src/server/wedding/tools/reply-page.test.ts
 */

const parts = build.all();

const person = (id: string, first: string, more: Partial<GuestPerson> = {}): GuestPerson =>
  ({ id, first, last: "", child: false, plusOf: null, reply: null, diet: null, allergy: null, ate: false, ...more });
const PLAN: GuestPlan = {
  couple: ["Mara", "Finn"], called: null, host: null, day: "2027-06-19", place: "The Orchard", where: "County Wicklow", at: "2 o'clock", eveningAt: "8 o'clock",
  replyBy: "2027-05-01", today: "2027-03-01", late: false, invited: "day", note: null, people: [person("wg-1", "Aoife"), person("wg-2", "Rob")],
};
const UNKNOWN = { couple: ["", ""], called: null, host: null, day: null, place: "", where: "", at: "", eveningAt: "", replyBy: null } as const;

/** The page's own functions, for looking at every step of it. */
type Page = { UI: { reply: string; g: Record<string, unknown> }; FRESH_G: () => Record<string, unknown>; HID: string; guestEl: (S: unknown) => string; goneEl: (why: string) => string; netWords: (why: string, S: unknown) => string; aloneWords: (S: unknown) => string; planOf: (w: GuestPlan) => unknown; CHANGE: { send: (S: unknown, id: string, x: GuestSay) => unknown } };
const make = new Function("LETTERS", "HASHES", "CSS", "FIRST", "SCRIPT", `${build.server().replace(/\nreturn \{\n {2}screen,[\s\S]*$/, "")}\nreturn { UI, FRESH_G, HID, guestEl, goneEl, netWords, aloneWords, planOf, CHANGE };`);
const page = (): Page => make([], [], "", "", "") as Page;
const draw = (plan: GuestPlan, g: Record<string, unknown> = {}, say?: GuestSay): string => {
  const P = page(), S = P.planOf(plan);
  P.UI.reply = P.HID; P.UI.g = { ...P.FRESH_G(), ...g };
  if (say) P.CHANGE.send(S, P.HID, say);
  return P.guestEl(S);
};
const read = (html: string): string => html.replace(/<(?:h1|h2|p|button|li|section|header)[^>]*>/g, "\n").replace(/<[^>]*>/g, "").replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&").replace(/\u00a0/g, " ").replace(/\n+/g, "\n").trim();
const says = (html: string, ...lines: string[]) => { const text = `\n${read(html)}\n`; for (const line of lines) assert.ok(text.includes(`\n${line}\n`), `“${line}” isn't on the page:\n${text}`); };
const saysNot = (html: string, words: RegExp) => assert.doesNotMatch(read(html), words);

test("one family and the day leave the server, and nothing else, whatever is in the rows", () => {
  const secret = "PRIVATE";
  const one = { ...person("wg-1", "Aoife", { last: "Byrne", reply: "yes", diet: "vegan", allergy: "nuts", ate: true }), how: secret, on: secret, before: secret, short: secret, pair: secret, phone: secret };
  const day = { couple: ["Mara", "Finn"], called: null, host: null, day: "2027-06-19", place: "The Orchard", where: "County Wicklow", at: "2", eveningAt: "8", replyBy: "2027-05-01", finalBy: secret, seats: secret, meals: true, today: "2027-03-01", cur: secret };
  const family = { day, late: false, household: { id: secret, name: `${secret} household`, invited: "day", note: "Can't wait", replied: true, ours: secret, group: secret, email: secret, care: secret, came: [secret], people: [one] }, households: [secret], costs: [secret] } as unknown as Family;
  const plan = guestPlan(family);
  assert.deepEqual(Object.keys(plan).sort(), ["at", "called", "couple", "day", "eveningAt", "host", "invited", "late", "note", "people", "place", "replyBy", "today", "where"]);
  assert.deepEqual(Object.keys(plan.people[0]!).sort(), ["allergy", "ate", "child", "diet", "first", "id", "last", "plusOf", "reply"]);
  assert.doesNotMatch(JSON.stringify(plan), new RegExp(secret));
  const html = makeReply().screen(plan, guestHead({ names: ["Mara", "Finn"], called: null, host: null }));
  assert.doesNotMatch(html, new RegExp(secret));
  // What comes back after an answer is made by the same two functions, so it holds no more than that.
  assert.deepEqual(Object.keys(makeReply().send(plan, { answers: { "wg-1": "no" } }, {}).w).sort(), Object.keys(plan).sort());
});

test("nothing of one family is left for the next", () => {
  makeReply().screen({ ...PLAN, note: "Only for them", people: [person("wg-9", "Zebedee")] });
  assert.doesNotMatch(makeReply().screen(PLAN), /Zebedee|Only for them|wg-9/);
});

test("an answer is checked to the letter", () => {
  const people = [{ id: "wg-1" }, { id: "wg-2" }], ok = (say: unknown, seen: unknown = {}) => readSay({ say, seen }, people) !== null;
  for (const say of [
    { answers: { "wg-1": "yes" } }, { answers: { "wg-1": "yes", "wg-2": "no" }, note: "See you there" }, { note: null }, { note: "" }, { note: "x".repeat(500) }, { diets: { "wg-1": "halal" } }, { diets: { "wg-1": null }, allergies: { "wg-1": null } },
    { allergies: { "wg-2": "ü".repeat(300) } }, { names: { "wg-2": "Máire Ní Bhriain" } },
  ]) assert.ok(ok(say), JSON.stringify(say).slice(0, 80));
  for (const say of [
    null, undefined, [], "yes", {}, { answers: {} }, { answers: null }, { answers: [["wg-1", "yes"]] }, { answers: { "wg-3": "yes" } }, { answers: { "wg-1": "yes", "wg-3": "yes" } }, { answers: { "wg-1": "maybe" } }, { answers: { "wg-1": null } }, { answers: { "wg-1": true } }, { answers: { __proto__: "yes" } },
    { note: 5 }, { note: ["a"] }, { note: "x".repeat(501) }, { diets: { "wg-1": "keto" } }, { diets: { "wg-1": "" } }, { allergies: { "wg-1": "x".repeat(301) } }, { allergies: { "wg-1": 1 } }, { needs: { "wg-1": "A chair by the door" } }, { names: { "wg-1": "" } }, { names: { "wg-1": "  " } }, { names: { "wg-1": null } }, { names: { "wg-1": { first: "A" } } }, { names: { "wg-1": "x".repeat(121) } },
    { answers: { "wg-1": "yes" }, group: "Family" }, { answers: { "wg-1": "yes" }, email: { "wg-1": "a@example.test" } }, { constructor: { "wg-1": "yes" } }, { toString: { "wg-1": "yes" } }, { invited: "day" },
  ]) assert.ok(!ok(say), JSON.stringify(say)?.slice(0, 80));
  const say = { answers: { "wg-1": "yes" } };
  for (const seen of [{}, { "a:wg-1": [""] }, { w: ["", "Hello"] }, { w: ["x".repeat(1000)] }]) assert.ok(ok(say, seen));
  for (const seen of [null, [], { "a:wg-1": "" }, { "a:wg-1": [1] }, { "z:wg-1": [""] }, { a: [""] }, { w: Array(61).fill("") }, { w: ["x".repeat(1001)] }, Object.fromEntries(Array.from({ length: 242 }, (_, i) => [`a:${i}`, [""]]))]) assert.ok(!ok(say, seen), JSON.stringify(seen)?.slice(0, 80));
  assert.equal(readSay({ say, seen: {}, token: "x" }, people), null);
  assert.equal(readSay({ say }, people), null);
});

test("what a guest has typed is text in the couple's own window too, also on the sheets of a phone", () => {
  // a sheet gets its title and the sentence under it as plain words, and turns both into text itself
  const people = readFileSync(new URL("../../../../wedding-tools/seating/people.js", import.meta.url), "utf8"), sheet = people.slice(people.indexOf("const sheet = ("), people.indexOf("document.body.append(w)"));
  assert.match(sheet, /<h4 aria-level="2">\$\{esc\(title\)\}<\/h4>\$\{sub \? `<p>\$\{esc\(sub\)\}<\/p>` : ""\}/);
});

test("everybody in the largest household the tools keep can answer at once", () => {
  const people = Array.from({ length: 60 }, (_, i) => ({ id: `wg-${i}` })), yes = (n: number) => Object.fromEntries(Array.from({ length: n }, (_, i) => [`wg-${i}`, "yes"])), seen = Object.fromEntries(people.flatMap(({ id }) => ["a", "d", "l", "n"].map((k) => [`${k}:${id}`, [""]])).concat([["w", [""]]]));
  assert.ok(readSay({ say: { answers: yes(60) }, seen }, people));
  assert.equal(readSay({ say: { answers: yes(61) }, seen }, [...people, { id: "wg-60" }]), null);
});

test("whatever is known of the wedding, the page has words for it", () => {
  says(draw(PLAN), "Mara and Finn", "Saturday 19 June 2027, 2 o'clock", "The Orchard, County Wicklow", "Aoife and Rob, will you be there?", "You can reply until 1 May, and change it until then.", "We'll both be there", "Only Aoife", "Only Rob", "We can't come", "One of us doesn't know yet");
  const names = (called: string | null, host: string | null) => ({ ...PLAN, couple: ["", ""] as const, called, host });
  says(draw(names("The Murphy wedding", null)), "The Murphy wedding", "Aoife and Rob, will you be there?");
  says(draw(names(null, "Orla")), "An invitation from Orla");
  says(draw(names(null, null)), "You're invited");
  // who the few words are for
  const last = { answers: { "wg-1": "yes", "wg-2": "yes" }, diets: { "wg-1": null, "wg-2": null } } as const;
  says(draw(PLAN, {}, last), "A few words for Mara and Finn, if you like"); says(draw(names("The Murphy wedding", null), {}, last), "A few words for the couple, if you like"); says(draw(names(null, "Orla"), {}, last), "A few words for Orla, if you like");
  // no day, no venue, no times, no last day to reply
  const undated = draw({ ...PLAN, day: null, replyBy: null });
  says(undated, "2 o'clock. The date is still to come", "The Orchard, County Wicklow", "Aoife and Rob, will you be there?"); saysNot(undated, /until|undefined|null|NaN/);
  says(draw({ ...PLAN, day: null, at: "" }), "The date is still to come"); says(draw({ ...PLAN, place: "" }), "County Wicklow"); says(draw({ ...PLAN, where: "" }), "The Orchard"); says(draw({ ...PLAN, at: "" }), "Saturday 19 June 2027");
  const bare = draw({ ...PLAN, ...UNKNOWN }); assert.equal(read(bare).split("\n").slice(0, 3).join(" / "), "You're invited / The date is still to come / Aoife and Rob, will you be there?"); saysNot(bare, /undefined|null|NaN|,\s*$/m);
  const done = { skip: { words: true } };
  says(draw(PLAN, done, last), "That's everything. See you on Saturday 19 June", "Add it to your calendar", "You can change all of this until 1 May, on this same page.");
  const later = draw({ ...PLAN, day: null, replyBy: null }, done, last); says(later, "That's everything. See you at the wedding"); saysNot(later, /calendar|undefined|null/);
  says(draw({ ...PLAN, late: true, replyBy: "2027-02-01" }, done, last), "Plans changed? Change it here, and give them a ring too.");
  // only for the evening
  const eve = { ...PLAN, invited: "evening" } as const;
  says(draw(eve), "Saturday 19 June 2027, from 8 o'clock", "Aoife and Rob, will you be there for the evening?"); says(draw({ ...eve, eveningAt: "" }), "Saturday 19 June 2027, for the evening"); says(draw({ ...eve, eveningAt: "", day: null }), "For the evening. The date is still to come");
  saysNot(draw(eve, {}, { answers: { "wg-1": "yes", "wg-2": "yes" } }), /eat/);
  // the day has been
  const over = { ...PLAN, today: "2027-06-20" };
  says(draw(over, {}, last), "Mara and Finn", "Saturday 19 June 2027", "Thank you for being there"); says(draw({ ...over, ...{ couple: ["", ""] as const, host: "Orla" } }), "The wedding", "Thank you for thinking of them"); assert.doesNotMatch(draw(over), /<button/);
  // nobody can come
  says(draw(PLAN, done, { answers: { "wg-1": "no", "wg-2": "no" } }), "Aoife and Rob can't come", "Thank you for letting them know");
});

test("one person, nine, a guest nobody has named, and two with the same name", () => {
  const with1 = (...people: GuestPerson[]) => ({ ...PLAN, people });
  says(draw(with1(person("wg-1", "Aoife"))), "Aoife, will you be there?", "I'll be there", "I can't come");
  says(draw(with1(person("wg-1", "Aoife")), {}, { answers: { "wg-1": "yes" } }), "Aoife is coming", "Is there anything you can't eat?", "I eat everything");
  const nine = with1(...["Siobhán", "Declan", "Aoife", "Rob", "Ella", "Úna", "Pádraig", "Caoimhe", "Oisín"].map((n, i) => person(`wg-${i}`, n)));
  says(draw(nine), "Siobhán, Declan, Aoife, Rob, Ella, Úna, Pádraig, Caoimhe and Oisín, will you be there?", "We'll all be there", "Some of us", "We can't come");
  const each = draw(nine, { open: "each", picks: { "wg-0": "yes" } }); says(each, "Who will be there?", "Declan, Aoife, Rob, Ella, Úna, Pádraig, Caoimhe and Oisín can reply later, on this same page."); assert.equal(each.match(/<li/g)?.length, 9);
  const brings = with1(person("wg-1", "Theo"), person("wg-2", "", { plusOf: "wg-1" }));
  says(draw(brings), "Theo, will you be there?", "Yes, and I'm bringing somebody", "Yes, on my own", "I can't come");
  says(draw(brings, {}, { answers: { "wg-1": "yes", "wg-2": "yes" } }), "Theo and Theo's guest are coming", "Who are you bringing?", "I don't know yet"); says(draw(brings, {}, { answers: { "wg-1": "yes", "wg-2": "no" } }), "Theo is coming, without a guest");
  // somebody nobody named and nobody brings
  const alone = with1(person("wg-1", "")); says(draw(alone), "Will you be there?", "I'll be there"); says(draw(alone, {}, { answers: { "wg-1": "yes" } }), "You are coming"); says(draw(alone, {}, { answers: { "wg-1": "no" } }), "You can't come");
  const two = with1(person("wg-1", ""), person("wg-2", "")); says(draw(two), "Will you be there?", "Only Guest 1", "Only Guest 2"); saysNot(draw(two, { open: "each" }), /Somebody/);
  says(draw(with1(person("wg-1", "Séamus", { last: "Murphy" }), person("wg-2", "Séamus", { last: "Kelly" }))), "Séamus Murphy and Séamus Kelly, will you be there?", "Only Séamus Murphy");
});

test("a name keeps its own direction, in every alphabet", () => {
  for (const [one, two, first] of [["Małgorzata", "Łukasz", "Święta"], ["ليلى", "عمر", "محمد"], ["さくら", "健太", "美咲"], ["Caoimhín", "Sadhbh", "Gráinne"]] as const) {
    const html = draw({ ...PLAN, couple: [one, two], people: [person("wg-1", first), person("wg-2", "Rob")] });
    assert.ok(html.includes(`<h1><bdi>${one}</bdi> and <bdi>${two}</bdi></h1>`)); assert.ok(html.includes(`<bdi>${first}</bdi> and <bdi>Rob</bdi>, will you be there?`));
  }
});

/* ---------- whatever anybody types is text ---------- */

const TAGS = new Set("main div header section h1 h2 p span bdi button ul li input textarea small svg path i".split(" "));
const ATTRIBUTES = new Set("class data-k data-fly data-do data-type data-enter data-scroll tabindex type aria-label aria-pressed aria-hidden role name value rows maxlength placeholder autocomplete disabled viewBox fill stroke stroke-width stroke-linecap stroke-linejoin d".split(" "));
/** Reads the page the way a browser does. Everything must be one of our own tags, with our own attributes, or text without a sign that could begin one. */
function onlyOurs(html: string): void {
  let at = 0;
  const tag = /<(\/?)([a-z][a-z0-9]*)((?:\s+[a-zA-Z-]+(?:="[^"<>]*")?)*)\s*\/?>/y;
  while (at < html.length) {
    const next = html.indexOf("<", at), text = html.slice(at, next < 0 ? html.length : next);
    assert.doesNotMatch(text, />|&(?!(?:amp|lt|gt|quot|#39);)/, `loose signs in “${text.slice(0, 80)}”`);
    if (next < 0) return;
    tag.lastIndex = next;
    const m = tag.exec(html);
    assert.ok(m, `not one of ours: ${html.slice(next, next + 120)}`);
    assert.ok(TAGS.has(m[2]!), `<${m[2]}>`);
    for (const [, name] of m[3]!.matchAll(/\s([a-zA-Z-]+)(?:="[^"]*")?/g)) assert.ok(ATTRIBUTES.has(name!), `${name} on <${m[2]}>`);
    at = tag.lastIndex;
  }
}

test("markup and quotes in every field are shown as they were typed, at every step of the page", () => {
  const nasty = [`<img src=x onerror=alert(1)>`, `"><script>alert(1)</script>`, `' onfocus='alert(1)' x='`, `</textarea><b>hi</b>`, `</script><!--`, `&lt;b&gt; &amp;`, `\${alert(1)}`, `$& $1 $\``, `a:b|c`, `<bdi>`, `javascript:alert(1)`];
  let n = 0;
  const bad = () => `${nasty[n++ % nasty.length]!}${n % 3 ? "" : " Byrne"}`;
  const people = (count: number): GuestPerson[] => Array.from({ length: count }, (_, i) => person(`wg-${i}`, i === 1 && count === 2 ? "" : bad(), { last: bad(), plusOf: i === 1 ? "wg-0" : null, child: i === 3 }));
  const steps: Record<string, unknown>[] = [{}, { open: "will" }, { open: "each" }, { open: "each", picks: { "wg-0": "yes", "wg-1": "no" } }, { open: "food" }, { open: "food", eats: "wg-0" }, { open: "words" }, { skip: { who: true } }, { skip: { who: true, words: true } }, { skip: { words: true }, typed: { gt: bad(), "gn-wg-1": bad(), "ga-wg-0": bad() }, said: "" }];
  let drawn = 0;
  for (let round = 0; round < 40; round += 1) {
    for (const count of [1, 2, 4]) {
      const who = people(count), ids = who.map((p) => p.id), plan: GuestPlan = { ...PLAN, ...(round % 4 === 1 ? { couple: ["", ""] as const, called: bad() } : round % 4 === 2 ? { couple: ["", ""] as const, host: bad() } : { couple: [bad(), bad()] as const }), place: bad(), where: bad(), at: bad(), eveningAt: bad(), invited: round % 5 ? "day" : "evening", day: round % 7 ? PLAN.day : null, today: round % 11 ? PLAN.today : "2028-01-01", note: round % 3 ? bad() : null, people: who };
      const all = (v: "yes" | "no") => Object.fromEntries(ids.map((id) => [id, v]));
      for (const say of [undefined, { answers: all("yes") }, { answers: all("no") }, { answers: { ...all("yes"), "wg-0": "no" } }, { answers: all("yes"), diets: { "wg-0": "vegan" }, allergies: Object.fromEntries(ids.map((id) => [id, bad()])), note: bad(), ...(count === 2 && { names: { "wg-1": bad() } }) }] as (GuestSay | undefined)[]) {
        for (const g of steps) { const html = draw(plan, { ...g, said: bad() }, say); onlyOurs(html); drawn += 1; }
      }
    }
  }
  assert.ok(drawn > 5000);
  // and it is there, word for word
  const html = draw({ ...PLAN, couple: [nasty[0]!, nasty[1]!], note: nasty[3]!, people: [person("wg-1", nasty[2]!)] }, {}, { answers: { "wg-1": "no" } });
  says(html, `${nasty[0]} and ${nasty[1]}`, `“${nasty[3]}”`, `${nasty[2]} can't come`);
  const P = page(), S = P.planOf({ ...PLAN, couple: [nasty[0]!, nasty[1]!] });
  for (const why of ["signal", "busy", "sent", "other"]) onlyOurs(P.netWords(why, S)); onlyOurs(P.aloneWords(S)); for (const why of ["gone", "lost", "limited", "broken"]) onlyOurs(P.goneEl(why));
});

test("the document runs its own two scripts and no other, whatever is in the plan", async () => {
  const made = await parts;
  const plan = { ...PLAN, note: `</script><script>alert(1)</script><!-- <script> \u2028`, people: [person("wg-1", `</script><img src=x onerror=alert(1)>`)] }, html = makeReply().screen(plan, guestHead(coupleOf(`</title><script>alert(1)</script>`, null)));
  const scripts = [...html.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g)];
  assert.deepEqual(scripts.map(([, a]) => a), ["", ` type="application/json" id="plan"`, ""]); assert.equal(html.match(/<script/gi)?.length, 3, "a script that the page didn't mean");
  assert.equal(scripts[0]![2], made.first); assert.equal(scripts[2]![2], made.script); assert.deepEqual(JSON.parse(scripts[1]![2]!), plan);
  const { createHash } = await import("node:crypto"), rules = /http-equiv="Content-Security-Policy" content="([^"]*)"/.exec(html)![1]!;
  for (const js of [made.first, made.script]) assert.ok(rules.includes(`'sha256-${createHash("sha256").update(js).digest("base64")}'`));
  assert.match(rules, /^default-src 'none'; script-src 'sha256-[^']+' 'sha256-[^']+'; /); assert.doesNotMatch(rules, /script-src[^;]*unsafe/); assert.match(rules, /connect-src 'self'/); assert.match(rules, /base-uri 'none'/);
  assert.doesNotMatch(html.replace(made.script, ""), /<img|<\/title><script/i);
});

test("the page is small, and an old phone can read it", async () => {
  const made = await parts;
  const kb = (s: string) => gzipSync(s, { level: 6 }).length / 1024, script = kb(made.script) + kb(made.first);
  assert.ok(script < 30, `the page's own script is ${script.toFixed(1)} KB compressed. 60 is the most it may ever be, and it was 23`);
  assert.ok(kb(makeReply().screen(PLAN)) < 70, "the whole page with its letters");
  // Safari knows a look behind since 16.4, and before that the whole script stops at one
  assert.doesNotMatch(made.script, /\(\?<[=!]/);
  assert.doesNotMatch(made.script, /\?\?|\|\|=|&&=|\?\.\(|\?\.\[|\?\.[a-z_$]/i); assert.doesNotMatch(made.first, /=>|`|\bconst\b|\blet\b/);
});

test("the head is the one the page always had, with the same card in messages", () => {
  const head = guestHead({ names: ["Mara", "Finn"], called: null, host: null }), has = (tag: string) => assert.ok(head.includes(tag), `${tag} is missing in\n${head}`);
  for (const [name, content] of [["viewport", "width=device-width, initial-scale=1, viewport-fit=cover"], ["theme-color", "#ffffff"], ["description", "Let them know if you can make it. It takes a minute."], ["referrer", "no-referrer"], ["robots", "noindex, nofollow, noarchive, nosnippet"], ["twitter:card", "summary_large_image"], ["twitter:description", "Let them know if you can make it. It takes a minute."], ["twitter:image:alt", "Signal Studio"], ["twitter:image:width", "1200"], ["twitter:image:height", "630"]]) has(`<meta name="${name}" content="${content}">`);
  for (const [name, content] of [["og:site_name", "Signal Studio"], ["og:type", "website"], ["og:image:width", "1200"], ["og:image:height", "630"], ["og:image:alt", "Signal Studio"]]) has(`<meta property="${name}" content="${content}">`);
  assert.match(head, /<meta property="og:image" content="https?:\/\/[^"]+\/opengraph-image">/); assert.match(head, /<meta name="twitter:image" content="https?:\/\/[^"]+\/opengraph-image">/); assert.match(head, /rel="icon"/); assert.match(head, /rel="apple-touch-icon"/);
  const title = (name: string | null, owner: string | null) => /<title>([^<]*)<\/title>/.exec(guestHead(coupleOf(name, owner)))![1];
  assert.equal(title("Mara & Finn", null), "Reply to Mara and Finn’s invitation"); assert.equal(title("The Murphy wedding", null), "The Murphy wedding: reply to your invitation"); assert.equal(title(null, "Orla Doyle"), "Reply to Orla’s invitation"); assert.equal(title(null, null), "Reply to your invitation");
  assert.doesNotMatch(guestHead(coupleOf(`"><script>alert(1)</script>`, null)), /<script/);
});

test("the day for their own calendar", () => {
  const cal = (plan: GuestPlan) => makeReply().calendar(plan)!, text = cal(PLAN).text;
  assert.equal(cal(PLAN).name, "Mara and Finn, 19 June"); assert.match(text, /SUMMARY:Mara and Finn get married\r\n/); assert.match(text, /DTSTART;VALUE=DATE:20270619\r\n/); assert.match(text, /LOCATION:The Orchard\\, County Wicklow\r\n/); assert.match(text, /DESCRIPTION:2 o'clock\r\n/);
  assert.match(cal({ ...PLAN, invited: "evening" }).text, /DESCRIPTION:The evening\\, from 8 o'clock\r\n/);
  assert.match(cal({ ...PLAN, couple: ["", ""], called: "The Murphy wedding" }).text, /SUMMARY:The Murphy wedding\r\n/); assert.match(cal({ ...PLAN, couple: ["", ""], host: "Orla" }).text, /SUMMARY:Orla's wedding\r\n/); assert.match(cal({ ...PLAN, ...UNKNOWN, day: PLAN.day }).text, /SUMMARY:(?:The w|W)edding\r\n/);
  assert.equal(makeReply().calendar({ ...PLAN, day: null }), null);
  const long = cal({ ...PLAN, place: `The Orchard;\nEND:VEVENT, ${"ü".repeat(90)}` }).text; for (const line of long.split("\r\n")) assert.ok(new TextEncoder().encode(line).length <= 75); assert.equal(long.match(/END:VEVENT\r\n/g)?.length, 1);
});
