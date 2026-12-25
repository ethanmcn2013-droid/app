import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { SETTINGS_APP_PATH, SETTINGS_CURRENCY_ANCHOR, TASKS_VIEW_PATHS, WEDDING_DATE_PAGE, WEDDING_REPLY_PATH, WEDDING_SEATING_APP_PATH } from "@/lib/product-urls";
import { addressOf, toolIn, waysFrom, wordIn } from "./tools-address";

const open = "/mara-and-finn-7acc01", here = { pathname: `${open}${WEDDING_SEATING_APP_PATH}`, origin: "https://app.example.com" };

test("every screen of the tools has an address on the wedding that is open, and is found by it again", () => {
  const at = (word: Parameters<typeof addressOf>[0]) => new URL(addressOf(word, here), here.origin);
  for (const word of ["guests", "money", "seat", "room", "print", "run"] as const) assert.equal(wordIn(at(word)), word);
  assert.equal(at("run").pathname, `${open}/run-sheet`);
  assert.equal(toolIn(at("run")), "run");
  // Whoever has the couple's link has a page of their own, and no tool.
  assert.equal(toolIn({ pathname: "/day/run-sheet" }), null);
});

/** The tools' own words for a wedding without a date, with the ways the app gives them. */
const undated = (ways: object, place?: string): string =>
  new Function("Core", `${readFileSync("wedding-tools/core/couple.js", "utf8")}; return Couple;`)({ ways }).undated(place);

test("whoever can set the wedding's date is led to where that is done, on the wedding that is open", () => {
  const ways = waysFrom({ setDate: true }, here);
  assert.equal(ways.date, `${open}${WEDDING_DATE_PAGE}`);
  assert.equal(undated(ways), `<a class="way" href="${ways.date}">Set the date</a>`);
});

test("nobody else is led there: the tools say that there is no date yet, and everything else has its way", () => {
  const { date, ...others } = waysFrom({ setDate: false }, here);
  assert.equal(date, undefined);
  assert.deepEqual([undated({ date }), undated({ date }, "The Orchard")], ["No date yet", "The Orchard, no date yet"]);
  assert.deepEqual(others, {
    name: `${open}${SETTINGS_APP_PATH}`,
    money: `${open}${SETTINGS_APP_PATH}#${SETTINGS_CURRENCY_ANCHOR}`,
    reopen: `${open}${TASKS_VIEW_PATHS.board}`,
    reply: `${here.origin}${WEDDING_REPLY_PATH}/`,
  });
});
