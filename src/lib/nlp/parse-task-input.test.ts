import assert from "node:assert/strict";
import { test } from "node:test";
import { parseTaskInput } from "@/lib/nlp/parse-task-input";

const now = new Date(2026, 11, 25, 12);
const title = (input: string) => parseTaskInput(input, now).title;

test("a word that ends in on, at or by keeps its end when a date follows it", () => {
  assert.equal(title("Write the words for the invitation 8 January"), "Write the words for the invitation");
  assert.equal(title("Plan the reception 9 January"), "Plan the reception");
  assert.equal(title("Buy Dad a hat tomorrow"), "Buy Dad a hat");
  assert.equal(title("Visit baby Ruby on Friday"), "Visit baby Ruby");
});

test("on, by, at and due go with the date when they stand alone", () => {
  for (const input of ["Pay the florist on 8 January", "Pay the florist by 8 January", "Pay the florist due 8 January", "Pay the florist due on 8 January", "Pay the florist - 8 January", "Pay the florist @ 8 January"]) assert.equal(title(input), "Pay the florist", input);
});
