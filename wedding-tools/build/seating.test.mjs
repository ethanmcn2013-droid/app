import assert from "node:assert/strict";
import test from "node:test";
import { part } from "../engine.mjs";
import { window1 } from "../checks/window.mjs";

const FILES = Object.fromEntries(["print", "seat", "people"].map((f) => [f, part(`seating/${f}.js`).replaceAll("\r\n", "\n")]));
/** One function of Seating as it stands in its file. */
const of = (file, name) => FILES[file].match(new RegExp(`^const ${name} = (?:.*;(?: //.*)?$|[\\s\\S]*?^\\};)`, "m"))[0];
const andList = (l) => (l.length < 2 ? l.join("") : `${l.slice(0, -1).join(", ")} and ${l.at(-1)}`), plural = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;

/** The list on Print of who isn't on the sign. HH: the families there are. seats: who sits where. here: the families seated from this list, which stay in it for a while */
const missing = ({ HH, queue, seats = {}, here = [], miss = 1 }) => {
  const P = Object.fromEntries(Object.values(HH).flatMap((h) => h.people.map((id) => [id, { id, n: id }]))), tableOf = (id) => (seats[id] ? { name: seats[id] } : undefined);
  return new Function("S", "HH", "P", "seatedHere", "tableOf", "miss", "plural", "andList", `"use strict";
    const twins = new Map(), namedHere = new Set(), COUPLE = [], esc = String, ico = () => "", addWord = String, inText = (t) => t.name, titleOf = (h) => h.short, whoLine = (h) => "<b>" + HH[h].short + "</b>", names = (l) => l, full = String, nrInRow = () => false, placed = () => [], onSign = () => true, moreTable = () => null, offerTable = () => ({ name: "Oak" }), CORE = { core: { ways: {} } }, T = () => null;
    const state = () => ({ c: { waiting: 0, everyone: 9 }, named: true, miss, nr: [], guests: [], same: [] });
    ${of("print", "missHTML")}
    return missHTML("sign");`)({ queue, print: {}, doc: "sign" }, HH, P, here, tableOf, miss, plural, andList);
};

test("Print draws its list when a family that was seated from it has gone since", () => {
  const byrne = { short: "the Byrnes", people: ["siobhan", "declan"] }, daly = { short: "Tom Daly", people: ["tom"] }, here = [{ h: "byrne", i: 0 }], seats = { siobhan: "Rowan", declan: "Rowan" };
  const there = missing({ HH: { byrne, daly }, queue: ["daly"], seats, here });
  assert.match(there, /the Byrnes[\s\S]*At Rowan[\s\S]*Tom Daly/, "they stay where they stood, with their table");
  const gone = missing({ HH: { daly }, queue: ["daly"], here });
  assert.ok(!gone.includes("Byrne") && gone.includes("Tom Daly"), "without them the list is there all the same");
});

/** who was added, and at which tables: the words after "Add them" */
const addedTo = new Function("inText", "andList", `"use strict"; return ${FILES.print.match(/^const addedTo = ([\s\S]*?);$/m)[1]};`)((t) => t.name, andList);
/** What a press on "Add them" does. l: who has a chair. row: the line in the phone's sheet the button stands in */
const addThem = (l, on = false, row = null) => {
  const S = { print: { nr: on } }, steps = [];
  const press = FILES.print.match(/^ {2}addnr: ([\s\S]*?),$/m)[1];
  new Function("S", "placed", "addedTo", "remember", "land", "drawAll", "drawHead", "$", `"use strict"; return ${press};`)(S, () => l.map((p) => ({ p, t: p.at })), addedTo, (t) => steps.push(t), () => 0, () => 0, () => 0, (q, e) => e[q])({ closest: () => row });
  return { said: S.note.text, on: S.print.nr, steps };
};

test("whoever adds those with no reply yet hears how many are printed, and at which tables: who has a chair and a name", () => {
  const [birch, ash, elm, oak] = ["Birch", "Ash", "Elm", "Oak"].map((name) => ({ name })), nr = { nr: true, at: birch }, bare = { nr: true, guest: true, at: ash }, at = (t, n) => Array(n).fill({ nr: true, at: t });
  assert.deepEqual(addThem([nr, nr, ...at(ash, 1), bare, {}, { guest: true }]), { said: "3 added: 2 at Birch and 1 at Ash.", on: true, steps: ["Adding those with no reply yet"] });
  assert.equal(addThem([nr, {}]).said, "1 added, at Birch.");
  assert.equal(addThem([...at(birch, 1), ...at(ash, 2), ...at(elm, 3), ...at(oak, 1)]).said, "7 added: 3 at Elm, 2 at Ash and 2 at 2 other tables.", "of many tables the two with the most are named");
  assert.deepEqual(addThem([bare, bare, {}]), { said: "They need a name first.", on: false, steps: [] }, "nobody is printed, so nothing has been done");
  const span = { textContent: "2 of them have a table" }; addThem([bare, bare], false, { firstChild: { span } });
  assert.equal(span.textContent, "They need a name first.", "on a phone the list lies over the head, so the line beside the button says it");
  assert.deepEqual(addThem([bare], true), { said: "Only people who said yes are on the sign and the cards.", on: false, steps: ["Taking off those with no reply yet"] });
});

const seated = (w, id) => w.X.S.tables.find((t) => t.seats.includes(id));

test("nobody stays in the hand who has gone, or whose table has", () => {
  const w = window1().start("mara", "seating"), { S } = w.X, pid = S.tables.find((t) => t.id === "hazel").seats[0], before = w.X.snap();
  assert.ok(seated(w, pid));
  S.carry = "nobody"; w.X.moveTo("rowan");
  assert.equal(S.carry, null, "a guest who isn't on the list any more");
  S.carry = pid; w.X.moveTo("a table that was taken away");
  assert.deepEqual([S.carry, w.X.snap()], [null, before], "and they are where they were");
  w.X.setCap("a table that was taken away", 1);
  assert.equal(w.X.snap(), before);
});

test("the table that was suggested after Change goes with the plan, there and back, and leafing on to another doesn't make it the suggested one", () => {
  const disk = new Map(), w = window1({ disk }).start("mara", "seating"), { S } = w.X, h = S.queue[0], first = w.X.firstUp().id, word = () => [w.X.upTable().id, w.X.penText()];
  assert.deepEqual(word(), [first, "Suggested"]);
  w.X.commitKeep(); w.X.save(); w.X.unseat(h); w.X.save();
  const next = w.X.upTable().id;
  assert.notEqual(next, first, "they are moving, so it isn't the table they have just left");
  assert.deepEqual([word(), w.X.passedBy()], [[next, "Suggested"], null]);
  const again = window1({ disk }).start(null, "seating");
  assert.deepEqual([again.X.S.queue[0], again.X.upTable().id, again.X.penText()], [h, next, "Suggested"], "the same in a window that is opened anew");
  w.X.undo(); w.X.undo();
  assert.deepEqual([S.queue[0], word(), w.X.passedBy()], [h, [first, "Suggested"], null], "taken back, it is the first one again");
  w.X.another(); const other = w.X.upTable().id;
  assert.deepEqual([word(), w.X.passedBy().id], [[other, "Also free"], first]);
  w.X.save(); w.X.sit();
  assert.deepEqual([word(), w.X.passedBy().id], [[other, "Also free"], first], "also when something else has come in meanwhile");
});

test("whoever leaves a table that wasn't the best one still has the best one suggested, now and later", () => {
  const disk = new Map(), w = window1({ disk }).start("mara", "seating"), { S } = w.X, h = S.queue[0], first = w.X.firstUp().id, card = (x) => [x.X.upTable().id, x.X.penText(), x.X.passedBy()?.id];
  w.X.another(); const other = w.X.upTable().id;
  w.X.commitKeep(); w.X.save(); w.X.unseat(h); w.X.save();
  assert.deepEqual([S.queue[0], card(w)], [h, [other, "Also free", first]], "theirs stays on the card");
  w.X.save(); w.X.sit();
  assert.deepEqual(card(w), [other, "Also free", first], "also when something else has come in meanwhile");
  assert.deepEqual(card(window1({ disk }).start(null, "seating")), [other, "Also free", first], "and in a window that is opened anew");
});

test("the phone's list says of the table on the card what the card says of it", () => {
  const row = (offer, best, mine) => new Function("trying", "firstUp", "isUp", "S", `"use strict"; ${of("seat", "penKind")}\n${of("seat", "penText")}\nreturn [penText(), rowText()];`)(() => mine, () => best, (t) => t === offer, { queue: ["h"], pick: null });
  assert.deepEqual(row("rowan", "rowan", false), ["Suggested", "Suggested"]);
  assert.deepEqual(row("rowan", "rowan", true), ["Suggested", "Suggested"], "chosen again after another was tried");
  assert.deepEqual(row("alder", "rowan", true), ["Trying this one", "Trying now"]);
  assert.deepEqual(row("alder", "rowan", false), ["Also free", "On the card"]);
});

test("a picture that never comes keeps neither the sign nor the PDF waiting for good", async () => {
  const never = new Promise(() => 0), waited = [], wait = (ms) => (waited.push(ms), Promise.resolve());
  await new Function("facesIn", "wait", "pagesOf", "want", "idOf", `"use strict"; ${of("print", "ready")}\nreturn ready("sign");`)(Promise.resolve(), wait, () => [{ it: [{ art: "a" }, { art: "b" }, { t: "Oak" }] }], () => never, String);
  await assert.rejects(new Function("wait", "fetch", "PAINTED", "createImageBitmap", "Image", `"use strict"; ${of("print", "painting")}\nreturn painting("a");`)(wait, () => never, { a: "a.webp" }, () => 0, class {}));
  assert.deepEqual(waited, [1500, 2000, 10000]);
});

test("what the rules refuse goes back, and Seating says so beside Undo", () => {
  const w = window1().start("mara", "seating"), { S } = w.X, NO = "That couldn’t be saved, so it is as it was before.", twice = S.tables.find((t) => t.id === "hazel").seats[0], oak = () => S.tables.find((t) => t.id === "oak"), before = w.X.snap(), n = w.X.history.length;
  w.CORE.core.wire({ changed: () => 0, may: () => true, meets: () => false, text: () => "null", over: false });
  w.X.remember("Somebody on two chairs"); oak().seats[oak().seats.indexOf(null)] = twice; S.note = { text: "Done." }; w.X.save();
  assert.deepEqual([S.note.text, w.X.snap(), w.X.history.length], [NO, before, n]);
  w.X.remember("Oak with a chair more"); oak().seats.push(null); oak().cap++; S.note = { text: "Oak has a chair more." }; w.X.save();
  assert.deepEqual([S.note.text, w.X.history.length], ["Oak has a chair more.", n + 1], "and what they allow is said as ever");
});

test("Escape while another table is being tried brings the suggested one back, as if they had never gone on from it", () => {
  const w = window1().start("mara", "seating"), { S } = w.X, h = S.queue[0], first = w.X.firstUp().id, is = () => [w.X.upTable().id, w.X.penText(), w.X.passedBy(), S.pick];
  assert.equal(w.X.untry(), false, "the suggested one is on the card already: Escape is for something else then");
  w.X.another(); assert.notEqual(w.X.upTable().id, first);
  assert.equal(w.X.untry(), true); assert.deepEqual(is(), [first, "Suggested", null, null]);
  w.X.tryAt("oak"); S.pick = { h, id: "oak", i: 1 }; w.X.untry(); assert.deepEqual(is(), [first, "Suggested", null, null], "a chair they chose goes too");
  S.offer[h] = first; S.mine[h] = true; S.pick = { h, id: first, i: 5 }; assert.equal(w.X.untry(), true); assert.deepEqual(is(), [first, "Suggested", null, null], "also when it is at that table");
  w.X.commitKeep(); w.X.save(); w.X.unseat(h); w.X.save(); const next = w.X.upTable().id; w.X.another(); w.X.untry(); w.X.save(); w.X.sit();
  assert.deepEqual([S.queue[0], next === first, ...is()], [h, false, next, "Suggested", null, null], "after Change that is the one after the best, and it stays so when news comes in");
});

test("the keyboard goes back without a ring to what has it already, unless they get about with the keys", () => {
  const did = [], e = { matches: () => false, blur: () => did.push("lets go"), focus: (o) => did.push(o.focusVisible ? "with a ring" : "without") }, src = part("seating/model-one.js").replaceAll("\r\n", "\n"), heard = {};
  const focusOn = new Function("addEventListener", "document", `"use strict"; ${src.match(/^let keys = false;$/m)[0]}\n${src.match(/^let handed = true;$/m)[0]}\n${src.match(/^addEventListener\("keydown".*$/m)[0]}\n${src.match(/^const focusOn = .*$/m)[0]}\nreturn focusOn;`)((k, f) => { heard[k] = f; }, { activeElement: e });
  heard.pointerdown(); heard.keydown({ key: "Escape" }); focusOn(e); assert.deepEqual(did.splice(0), ["lets go", "without"]);
  heard.keydown({ key: "Tab" }); heard.keydown({ key: "Escape" }); focusOn(e); assert.deepEqual(did, ["with a ring"]);
});
