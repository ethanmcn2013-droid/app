import assert from "node:assert/strict";
import { test } from "node:test";
import { coupleOf, coupleTitle, namesIn, placeNames, weddingWords } from "./couple";

/**
 * Who guests are told is getting married. It comes from what the wedding is
 * called, so the names must be found however people write them, and never be
 * made up: anything else is shown exactly as it was typed.
 *
 * Run with: node --import tsx --test src/lib/wedding/couple.test.ts
 */

test("a wedding's name gives both names, however it is written", () => {
  for (const typed of [
    "Aoife & Conor", "Aoife and Conor", "Aoife&Conor", "Aoife + Conor", "  Aoife   &  Conor ",
    "Aoife & Conor’s wedding", "Aoife & Conor's Wedding 2027", "Aoife & Conor Wedding", "Aoife’s & Conor’s wedding", "Aoife & Conor’s big day", "Aoife and Conor's Big Fat Irish Wedding", "Aoife & Conor...",
    "The wedding of Aoife and Conor", "Our wedding: Aoife & Conor", "Wedding - Aoife & Conor",
    "Aoife & Conor 2027", "Aoife & Conor 18.09.2027", "Aoife & Conor, 18 September 2027", "Aoife & Conor | The Orchard", "💍 Aoife & Conor 💍",
  ]) assert.deepEqual(namesIn(typed), ["Aoife", "Conor"], typed);
  for (const [typed, ...names] of [
    ["Aoife & James’ wedding", "Aoife", "James"],
    ["Sandra & Andy", "Sandra", "Andy"],
    ["Seán Ó Súilleabháin & Róisín Ní Bhriain", "Seán Ó Súilleabháin", "Róisín Ní Bhriain"],
    ["Anne-Marie Byrne & Conor de Búrca", "Anne-Marie Byrne", "Conor de Búrca"],
    ["Aoife O’ Brien & Conor O’Shea’s wedding", "Aoife O’ Brien", "Conor O’Shea"],
    ["Mary Kate & John Paul", "Mary Kate", "John Paul"],
    ["Aoife B. & Conor M.", "Aoife B.", "Conor M."],
    ["محمد & فاطمة", "محمد", "فاطمة"],
  ]) assert.deepEqual(namesIn(typed!), names, typed);
});

test("in any doubt, people read the name as it was typed", () => {
  for (const typed of [
    "The Murphy wedding", "Our wedding", "Aoife", "Aoife’s wedding", "Aoife ❤️ Conor", "aoife & conor", "Aoife &",
    "Aoife & Conor & Fiadh", "Aoife, Conor & Fiadh", "Aoife & Conor and family", "Aoife & Conor get married", "Aoife & Conor September 2027",
    "Aoife and Conors wedding", "Wedding planning and budget", "Our wedding and honeymoon", "Flowers and catering",
    // Capitals don't make a name of the words around one.
    "Aoife & Conor Say I Do", "Aoife & Conor Are Getting Married", "Aoife & Conor Italy", "Aoife & Conor Dromoland Castle", "Save The Date Aoife & Conor", "Team Aoife & Conor",
    "Aoife & Conor Murphy", "Mr & Mrs", "Mr & Mrs Murphy", "Me & Conor", "Wedding Planning & Budget", "Black & White Wedding", "The Murphys & The Kellys", "Aoife’s Mum & Conor Murphy",
  ]) {
    assert.equal(namesIn(typed), null, typed);
    assert.equal(coupleTitle(coupleOf(typed, "Orla Doyle")), typed);
  }
});

test("a note beside the names stays private", () => {
  assert.doesNotMatch(JSON.stringify(coupleOf("Aoife & Conor (surprise for Niamh)", "Orla Doyle")), /surprise|Niamh|Orla/);
});

test("the couple's places at a table carry their own names, whoever is planning", () => {
  const wed = coupleOf("Aoife & Conor", "Orla Doyle");
  assert.deepEqual(placeNames(wed, ["Orla", "Niamh"]), ["Aoife", "Conor"]);
  assert.deepEqual(placeNames(wed, ["Orla"]), ["Aoife", "Conor"]);
  // An account that is one of them keeps its own place, and the rules saved with it.
  assert.deepEqual(placeNames(wed, ["Conor", "Aoife"]), ["Conor", "Aoife"]);
  assert.deepEqual(placeNames(wed, ["aoife", "Niamh"]), ["Aoife", "Conor"]);
  assert.deepEqual(placeNames(wed, ["Orla", "Aoife"]), ["Conor", "Aoife"]);
  assert.deepEqual(placeNames(coupleOf("Seán & Catherine", null), ["Cathy", "Seanie"]), ["Catherine", "Seán"]);
  assert.deepEqual(placeNames(coupleOf("Liz & Tom", null), ["Thomas", "Elizabeth"]), ["Tom", "Liz"]);
  assert.deepEqual(placeNames(coupleOf("Anna & Annabel", null), ["Annabel", "Anna"]), ["Annabel", "Anna"]);
  // A name on one side only is in doubt for guests, but an account it mentions is still one of them.
  assert.deepEqual(placeNames(coupleOf("Aoife & Conor Murphy", null), ["Conor", "Aoife"]), ["Conor", "Aoife"]);
  assert.deepEqual(placeNames(coupleOf("Aoife & Conor Murphy", null), ["Orla", "Aoife"]), ["Aoife’s partner", "Aoife"]);
  // With no names to go by, a second account is not taken for the other half.
  assert.deepEqual(placeNames(coupleOf("The Murphy wedding", "Aoife Murphy"), ["Aoife", "Niamh"]), ["Aoife", "Aoife’s partner"]);
  assert.deepEqual(placeNames(coupleOf(null, null), [null, "Niamh"]), ["Partner", "Partner"]);
});

test("a subject line reads as a sentence, whatever is known", () => {
  const lines = [coupleOf("Aoife & Conor", "Orla Doyle"), coupleOf("The Murphy wedding", "Orla Doyle"), coupleOf(null, "Orla Doyle"), coupleOf(null, null)].map(weddingWords);
  assert.deepEqual(lines, ["Aoife and Conor’s wedding", "The Murphy wedding", "Orla’s wedding", "the wedding"]);
});
