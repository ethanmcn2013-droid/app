import assert from "node:assert/strict";
import { test } from "node:test";
import type { Metadata } from "next";
import { boardCard, giftCard, invitationCard, invoiceCard, replyCard } from "@/lib/link-card";
import { linkLabel } from "@/lib/link-label";

const cards: readonly Metadata[] = [
  invitationCard({ from: "Aoife", to: "Aoife & Conor" }),
  invitationCard(null),
  giftCard("The Orchard"),
  giftCard(null),
  boardCard("Aoife & Conor"),
  boardCard(null),
  replyCard(["Aoife", "Conor"]),
  replyCard([]),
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

test("a link is shown without its code", () => {
  assert.equal(linkLabel("https://app.signalstudio.ie/share/4f0c9a"), "app.signalstudio.ie/share/…");
  assert.equal(linkLabel("signalstudio.ie/reply/4f0c9a"), "signalstudio.ie/reply/…");
  assert.equal(linkLabel("https://timeline.signalstudio.ie/s/"), "timeline.signalstudio.ie/s/…");
});
