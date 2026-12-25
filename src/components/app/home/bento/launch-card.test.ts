import assert from "node:assert/strict";
import { before, test } from "node:test";
import { createElement, type ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import "@/test/without-styles";

let LaunchCard: typeof import("./launch-card").LaunchCard;
before(async () => { ({ LaunchCard } = await import("./launch-card")); });

const card = (more: Partial<ComponentProps<typeof LaunchCard>> = {}) =>
  renderToStaticMarkup(createElement(LaunchCard, { launches: [], hasProjects: true, targetHref: "/a-wedding/overview?set=target", createProjectHref: "/welcome", ...more }));
const links = (html: string) => [...html.matchAll(/<a [^>]*href="([^"]*)"/g)].map((m) => m[1]);

test("Home asks for a target date with the way to it, and only whoever can set it there is led to it", () => {
  assert.deepEqual(links(card()), ["/a-wedding/overview?set=target"]);
  assert.match(card(), /Give a project a target date/);

  const reads = card({ targetHref: null });
  assert.deepEqual(links(reads), []);
  assert.match(reads, /No target dates yet/);
  // Nothing in it tells them to do what they can't.
  assert.doesNotMatch(reads, /Set a target date|Give a project|Set up/);
});

test("somebody without a project is led to their first one either way", () => {
  for (const targetHref of ["/projects", null]) assert.deepEqual(links(card({ hasProjects: false, targetHref })), ["/welcome"]);
});
