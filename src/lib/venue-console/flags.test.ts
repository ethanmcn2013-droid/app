import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { canVenueConsoleIssue, isVenueConsoleEnabled, resolveVenueConsoleGate, VENUE_CONSOLE_ENV_KEY } from "./flags";

test("the console is off in production and on in development and test", () => {
  assert.equal(isVenueConsoleEnabled({ NODE_ENV: "production" }), false);
  assert.equal(isVenueConsoleEnabled({ NODE_ENV: "development" }), true);
  assert.equal(isVenueConsoleEnabled({ NODE_ENV: "test" }), true);
});

test("the switch is explicit either way", () => {
  assert.equal(isVenueConsoleEnabled({ NODE_ENV: "production", [VENUE_CONSOLE_ENV_KEY]: "true" }), true);
  assert.equal(isVenueConsoleEnabled({ NODE_ENV: "development", [VENUE_CONSOLE_ENV_KEY]: "off" }), false);
  // Blank means unset, so a cleared variable falls back instead of opening the console.
  assert.equal(isVenueConsoleEnabled({ NODE_ENV: "production", [VENUE_CONSOLE_ENV_KEY]: "  " }), false);
  assert.equal(isVenueConsoleEnabled({ NODE_ENV: "production", [VENUE_CONSOLE_ENV_KEY]: "maybe" }), false);
});

test("off hides the entry and closes writes", () => {
  assert.deepEqual(resolveVenueConsoleGate({ NODE_ENV: "production" }), { entryVisible: false, writesAllowed: false });
  assert.deepEqual(
    resolveVenueConsoleGate({ NODE_ENV: "production", [VENUE_CONSOLE_ENV_KEY]: "on" }),
    { entryVisible: true, writesAllowed: true },
  );
});

test("making a plan needs the console switch and the issuance switch", () => {
  const on = { NODE_ENV: "production", [VENUE_CONSOLE_ENV_KEY]: "true" };
  assert.equal(canVenueConsoleIssue(on), false, "issuance is not enabled");
  assert.equal(canVenueConsoleIssue({ ...on, VENUE_ISSUANCE_ENABLED: "true" }), false, "issuance has no environment");
  assert.equal(canVenueConsoleIssue({ ...on, VENUE_ISSUANCE_ENABLED: "true", VENUE_ISSUANCE_ENVIRONMENT: "nonsense" }), false);
  assert.equal(canVenueConsoleIssue({ ...on, VENUE_ISSUANCE_ENABLED: "true", VENUE_ISSUANCE_ENVIRONMENT: "internal_test" }), true);
  // The issuance switch alone never opens the console.
  assert.equal(
    canVenueConsoleIssue({ NODE_ENV: "production", VENUE_ISSUANCE_ENABLED: "true", VENUE_ISSUANCE_ENVIRONMENT: "internal_test" }),
    false,
  );
});

/**
 * Turning the console off must never break an issued plan or a redemption.
 * The surest way to keep that true is for the code that redeems a plan, and
 * the code that holds its capacity, never to read the switch at all. This
 * reads their source and fails if one of them starts to.
 */
test("redemption and issuance never read the console switch", () => {
  const read = (relative: string) => readFileSync(new URL(relative, import.meta.url), "utf8");
  const issuanceDir = new URL("../../server/venue-issuance/", import.meta.url);
  const sources: Array<[string, string]> = [
    ["server/actions/comp.ts", read("../../server/actions/comp.ts")],
    ["server/db/comp-redemption.ts", read("../../server/db/comp-redemption.ts")],
    ["server/db/couple-access-term.ts", read("../../server/db/couple-access-term.ts")],
    ["lib/venue-issuance/protocol.ts", read("../venue-issuance/protocol.ts")],
    ["lib/venue-issuance/service-auth.ts", read("../venue-issuance/service-auth.ts")],
    ["app/api/internal/venue-issuance/route.ts", read("../../app/api/internal/venue-issuance/route.ts")],
    ...readdirSync(issuanceDir)
      .filter(name => name.endsWith(".ts") && !name.endsWith(".test.ts"))
      .map((name): [string, string] => [`server/venue-issuance/${name}`, readFileSync(new URL(name, issuanceDir), "utf8")]),
  ];
  assert.ok(sources.length >= 9, "the redemption and issuance sources were found");
  for (const [name, source] of sources) {
    assert.equal(source.includes(VENUE_CONSOLE_ENV_KEY), false, `${name} reads ${VENUE_CONSOLE_ENV_KEY}`);
    assert.doesNotMatch(source, /venue-console/, `${name} imports from the venue console`);
  }
});

/** The service route stays service to service: nothing in it knows what a session is. */
test("the issuance route and handler import nothing from authentication", () => {
  const read = (relative: string) => readFileSync(new URL(relative, import.meta.url), "utf8");
  for (const [name, source] of [
    ["route.ts", read("../../app/api/internal/venue-issuance/route.ts")],
    ["handler.ts", read("../../server/venue-issuance/handler.ts")],
    ["store.ts", read("../../server/venue-issuance/store.ts")],
  ] as const) {
    assert.doesNotMatch(source, /@\/server\/auth|@clerk\/|getCurrentUser|getActiveWorkspace|cookies\(\)/, `${name} reaches for a session`);
  }
});
