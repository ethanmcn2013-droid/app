import assert from "node:assert/strict";
import test from "node:test";
import { part } from "../engine.mjs";

const PHONE = 390, COMPUTER = 1920, DATE = "/a-wedding/overview?set=target#wedding-date";

/** What stands beside the word Guests, drawn without a page. way: where the date is set, and nothing for whoever can't set it. */
const guests = (wedding, { width, way }) => new Function("innerWidth", "S", "way", `"use strict";
  const Core = { ways: { date: way } }, CORE = { core: Core }, UI = { open: null }, esc = String, act = () => "", toGo = () => "79 days to go";
  ${part("core/couple.js")}
  ${part("guests/day.js").match(/^const whenEl = [\s\S]*?^};$/m)[0]}
  return whenEl(S);`)(width, { day: "", place: "", ...wedding }, way);
const links = (html) => [...html.matchAll(/<a [^>]*href="([^"]*)"[^>]*>([^<]*)<\/a>/g)].map((m) => [m[1], m[2]]);
const buttons = (html) => [...html.matchAll(/<button [^>]*>([^<]*)<\/button>/g)].map((m) => m[1]);

test("before a wedding has a date, the head of Guests leads to it, on a phone as well", () => {
  for (const place of ["", "The Orchard"]) {
    const phone = guests({ place }, { width: PHONE, way: DATE });
    assert.deepEqual([links(phone), buttons(phone)], [[[DATE, "Set the date"]], []]);
    assert.doesNotMatch(phone, /No date yet/);
    const computer = guests({ place }, { width: COMPUTER, way: DATE });
    assert.deepEqual([links(computer), buttons(computer)], [[[DATE, "Set the date"]], [place || "Add the venue"]]);
  }
});

test("whoever can't set the date is led nowhere, and finds what is known of the day under it", () => {
  for (const [width, place, says] of [[PHONE, "", "No date yet"], [PHONE, "The Orchard", "No date yet"], [COMPUTER, "", "No date yet"], [COMPUTER, "The Orchard", "The Orchard, no date yet"]]) {
    const head = guests({ place }, { width });
    assert.deepEqual([links(head), buttons(head)], [[], [says]]);
  }
});

test("once there is a date, the days are what opens it", () => {
  for (const way of [DATE, undefined]) assert.deepEqual(buttons(guests({ day: "2026-10-03", place: "The Orchard" }, { width: PHONE, way })), ["79 days to go"]);
  assert.deepEqual(links(guests({ day: "2026-10-03" }, { width: PHONE, way: DATE })), []);
});
