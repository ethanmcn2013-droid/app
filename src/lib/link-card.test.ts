import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import type { Metadata } from "next";
import { boardCard, dayCard, giftCard, invitationCard, invoiceCard, replyCard } from "@/lib/link-card";
import { linkLabel } from "@/lib/link-label";
import { coupleOf } from "@/lib/wedding/couple";

const cards: readonly Metadata[] = [
  invitationCard({ from: "Aoife", to: "Aoife & Conor" }),
  invitationCard(null),
  giftCard("The Orchard"),
  giftCard(null),
  boardCard("Aoife & Conor"),
  boardCard(null),
  replyCard(coupleOf("Aoife & Conor", "Orla Doyle")),
  replyCard(coupleOf("The Murphy wedding", "Orla Doyle")),
  replyCard(coupleOf(null, "Orla Doyle")),
  replyCard(null),
  dayCard(coupleOf("Aoife & Conor", "Orla Doyle")),
  dayCard(coupleOf("The Murphy wedding", "Orla Doyle")),
  dayCard(null),
  invoiceCard({ kind: "invoice", number: "INV-1" }),
  invoiceCard(null),
];

test("every link we make for someone else has a full preview and stays out of search", () => {
  for (const card of cards) {
    assert.ok(card.title && card.description);
    assert.deepEqual(card.robots, { index: false, follow: false });
    assert.equal(card.openGraph?.title, card.title);
    assert.equal(card.twitter?.title, card.title);
    assert.equal(JSON.stringify(card.openGraph?.images), JSON.stringify(card.twitter?.images));
    assert.match(JSON.stringify(card.openGraph?.images), /"url":"\/opengraph-image"/);
  }
});

test("an invitation from someone with no name saved doesn't give away their email address", () => {
  const card = invitationCard({ from: "aoife@example.test", to: "Aoife & Conor" });
  assert.doesNotMatch(JSON.stringify(card), /example\.test/);
  assert.match(String(card.title), /Aoife & Conor/);
});

test("a picture's font is in the repo, because the live site has no node_modules/geist", () => {
  const app = path.join(process.cwd(), "src", "app");
  const pictures = readdirSync(app, { recursive: true, encoding: "utf8" }).filter((file) => file.endsWith("opengraph-image.tsx"));
  const sources = pictures.map((file) => readFileSync(path.join(app, file), "utf8"));
  const fonts = sources.flatMap((source) => [...source.matchAll(/"([^"]+\.ttf)"/g)].map(([, font]) => font));
  assert.ok(fonts.includes("Geist-Regular.ttf"));
  for (const font of fonts) assert.ok(existsSync(path.join(process.cwd(), "assets", "fonts", font)), font);
  for (const source of sources) assert.doesNotMatch(source, /"node_modules"/);
});

test("a link is shown without its code", () => {
  assert.equal(linkLabel("https://app.signalstudio.ie/share/4f0c9a"), "app.signalstudio.ie/share/…");
  assert.equal(linkLabel("signalstudio.ie/reply/4f0c9a"), "signalstudio.ie/reply/…");
  assert.equal(linkLabel("https://timeline.signalstudio.ie/s/"), "timeline.signalstudio.ie/s/…");
});
