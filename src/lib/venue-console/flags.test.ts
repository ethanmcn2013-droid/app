import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import {
  canVenueConsoleIssue, isVenueConsoleEnabled, resolveVenueConsoleGate, resolveVenueIssuanceSwitch, VENUE_CONSOLE_ENV_KEY,
} from "./flags";

// Invented values. None of them is, or opens, anything real.
const INVENTED_TOKEN = "invented-test-token";
const REMOTE_DATABASE = "libsql://invented-database.example.test";
const FILE_DATABASE = "file:./invented-local.db";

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

test("with no explicit setting the console is on only outside production, with no TASKS_AUTH_TOKEN and with a file or absent TASKS_DATABASE_URL", () => {
  // Every condition met.
  assert.equal(isVenueConsoleEnabled({ NODE_ENV: "development" }), true, "no database address");
  assert.equal(isVenueConsoleEnabled({ NODE_ENV: "development", TASKS_DATABASE_URL: FILE_DATABASE }), true, "a file database");
  assert.equal(isVenueConsoleEnabled({ NODE_ENV: "development", TASKS_DATABASE_URL: "" }), true, "a blank address is unset");
  assert.equal(isVenueConsoleEnabled({ NODE_ENV: "development", TASKS_AUTH_TOKEN: " " }), true, "a blank token is unset");
  // One condition missing at a time.
  assert.equal(isVenueConsoleEnabled({ NODE_ENV: "production", TASKS_DATABASE_URL: FILE_DATABASE }), false, "a production build");
  assert.equal(isVenueConsoleEnabled({ NODE_ENV: "development", TASKS_AUTH_TOKEN: INVENTED_TOKEN }), false, "an auth token is set");
  assert.equal(isVenueConsoleEnabled({ NODE_ENV: "development", TASKS_DATABASE_URL: REMOTE_DATABASE }), false, "a remote database");
  assert.equal(isVenueConsoleEnabled({ NODE_ENV: "test", TASKS_DATABASE_URL: "https://invented.example.test" }), false, "an http database");
  // An explicit setting wins either way.
  assert.equal(
    isVenueConsoleEnabled({
      NODE_ENV: "production", TASKS_AUTH_TOKEN: INVENTED_TOKEN, TASKS_DATABASE_URL: REMOTE_DATABASE, [VENUE_CONSOLE_ENV_KEY]: "true",
    }),
    true,
    "explicitly on",
  );
  assert.equal(
    isVenueConsoleEnabled({ NODE_ENV: "development", TASKS_DATABASE_URL: FILE_DATABASE, [VENUE_CONSOLE_ENV_KEY]: "false" }),
    false,
    "explicitly off",
  );
  assert.deepEqual(
    resolveVenueConsoleGate({ NODE_ENV: "development", TASKS_DATABASE_URL: REMOTE_DATABASE }),
    { entryVisible: false, writesAllowed: false },
  );
});

test("off hides the entry and closes writes", () => {
  assert.deepEqual(resolveVenueConsoleGate({ NODE_ENV: "production" }), { entryVisible: false, writesAllowed: false });
  assert.deepEqual(
    resolveVenueConsoleGate({ NODE_ENV: "production", [VENUE_CONSOLE_ENV_KEY]: "on" }),
    { entryVisible: true, writesAllowed: true },
  );
});

test("the issuance switch is on only for exactly true and a known environment", () => {
  assert.deepEqual(resolveVenueIssuanceSwitch({}), { on: false });
  assert.deepEqual(resolveVenueIssuanceSwitch({ VENUE_ISSUANCE_ENABLED: "true" }), { on: false }, "no environment");
  assert.deepEqual(resolveVenueIssuanceSwitch({ VENUE_ISSUANCE_ENABLED: "true", VENUE_ISSUANCE_ENVIRONMENT: "nonsense" }), { on: false });
  for (const value of ["TRUE", "1", "yes", "on", " true", ""]) {
    assert.deepEqual(
      resolveVenueIssuanceSwitch({ VENUE_ISSUANCE_ENABLED: value, VENUE_ISSUANCE_ENVIRONMENT: "internal_test" }),
      { on: false },
      `"${value}" is not exactly true`,
    );
  }
  assert.deepEqual(
    resolveVenueIssuanceSwitch({ VENUE_ISSUANCE_ENABLED: "true", VENUE_ISSUANCE_ENVIRONMENT: "internal_test" }),
    { on: true, environment: "internal_test" },
  );
  assert.deepEqual(
    resolveVenueIssuanceSwitch({ VENUE_ISSUANCE_ENABLED: "true", VENUE_ISSUANCE_ENVIRONMENT: "production" }),
    { on: true, environment: "production" },
  );
  // The console switch never turns issuance on.
  assert.deepEqual(resolveVenueIssuanceSwitch({ [VENUE_CONSOLE_ENV_KEY]: "true", NODE_ENV: "development" }), { on: false });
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

test("canVenueConsoleIssue agrees with the switch", () => {
  const consoles = [{ NODE_ENV: "production" }, { NODE_ENV: "production", [VENUE_CONSOLE_ENV_KEY]: "true" }, { NODE_ENV: "development" }];
  const enabled = [undefined, "true", "false", "TRUE"];
  const environments = [undefined, "internal_test", "production", "staging"];
  for (const base of consoles) {
    for (const VENUE_ISSUANCE_ENABLED of enabled) {
      for (const VENUE_ISSUANCE_ENVIRONMENT of environments) {
        const env = { ...base, VENUE_ISSUANCE_ENABLED, VENUE_ISSUANCE_ENVIRONMENT };
        assert.equal(
          canVenueConsoleIssue(env),
          resolveVenueConsoleGate(env).writesAllowed && resolveVenueIssuanceSwitch(env).on,
          JSON.stringify(env),
        );
      }
    }
  }
});

/**
 * The console's issuance switch and the signed issuance route must give the
 * same answer, so a plan can never be given by one path while the other is
 * off. This package imports nothing from the server, so both halves are read
 * from source: the route computes `enabled` with the switch's expression, and
 * the handler's first statement answers 503 when `enabled` is false, before
 * its signature check answers 401. The handler's behaviour for both is proved
 * by running it in `src/server/venue-issuance/store.test.ts`.
 */
test("the switch and the signed route agree: off answers 503, on with no signature answers 401", () => {
  const read = (relative: string) => readFileSync(new URL(relative, import.meta.url), "utf8").replace(/\s+/g, " ");
  const route = read("../../app/api/internal/venue-issuance/route.ts");
  assert.match(route, /const environment = process\.env\.VENUE_ISSUANCE_ENVIRONMENT;/);
  assert.match(
    route,
    /enabled: process\.env\.VENUE_ISSUANCE_ENABLED === "true" && \(environment === "internal_test" \|\| environment === "production"\),/,
    "the route's enabled expression is the switch's expression",
  );

  const handler = read("../../server/venue-issuance/handler.ts");
  const body = handler.slice(handler.indexOf("export async function handleVenueIssuance("));
  assert.ok(body.length > 0, "the handler was found");
  const first = body.slice(body.indexOf("{") + 1).trimStart();
  assert.ok(
    first.startsWith('if (!service.enabled || !validIssuanceAuth(service.auth)) return response({ error: "unavailable" }, 503);'),
    "the handler's first statement answers 503 when the switch is off",
  );
  const unsigned = body.indexOf('if (!verifyIssuanceRequest(request, body, service.auth, now)) return response({ error: "unauthorized" }, 401);');
  assert.ok(unsigned > 0, "an unsigned request answers 401");
  assert.ok(body.indexOf("executeVenueIssuance(") > unsigned, "the signature is checked before the store is reached");

  // The switch's answer is the route's expression, case by case.
  const routeEnabled = (env: Readonly<Record<string, string | undefined>>) =>
    env.VENUE_ISSUANCE_ENABLED === "true" &&
    (env.VENUE_ISSUANCE_ENVIRONMENT === "internal_test" || env.VENUE_ISSUANCE_ENVIRONMENT === "production");
  for (const VENUE_ISSUANCE_ENABLED of [undefined, "true", "yes", "TRUE", ""]) {
    for (const VENUE_ISSUANCE_ENVIRONMENT of [undefined, "internal_test", "production", "staging"]) {
      const env = { VENUE_ISSUANCE_ENABLED, VENUE_ISSUANCE_ENVIRONMENT };
      assert.equal(resolveVenueIssuanceSwitch(env).on, routeEnabled(env), JSON.stringify(env));
    }
  }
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
    ["app/redeem/[code]/page.tsx", read("../../app/redeem/[code]/page.tsx")],
    ["server/account-erasure.ts", read("../../server/account-erasure.ts")],
    ["server/projects/project-deletion-rows.ts", read("../../server/projects/project-deletion-rows.ts")],
    ...readdirSync(issuanceDir)
      .filter(name => name.endsWith(".ts") && !name.endsWith(".test.ts"))
      .map((name): [string, string] => [`server/venue-issuance/${name}`, readFileSync(new URL(name, issuanceDir), "utf8")]),
  ];
  assert.ok(sources.length >= 12, "the redemption, erasure and issuance sources were found");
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
