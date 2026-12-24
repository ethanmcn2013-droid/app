import assert from "node:assert/strict";
import { before, test } from "node:test";
import { eq } from "drizzle-orm";
import { assertProjectId } from "@/lib/projects/project-ref";
import { saveThenOpen } from "@/lib/wedding/name-answer";
import { freshFileDb } from "@/server/db/memory-test-db";
import { compCodes, entitlements, users, workspaceMembers, workspaces } from "@/server/db/schema";
import { hasNoName, isUnnamedWedding } from "./wedding-name";

let claim: typeof import("@/server/db/comp-redemption").claimCompEntitlement;
let askForName: typeof import("./name-question").askForName;
before(async () => {
  process.env.NEXT_PUBLIC_SIGNAL_ACCESS_MODE = "review";
  process.env.NEXT_PUBLIC_SIGNAL_DEPLOYMENT_ENV = "preview";
  claim = (await import("@/server/db/comp-redemption")).claimCompEntitlement;
  askForName = (await import("./name-question")).askForName;
});

const OWNER = { ownerClerkId: "user_2AbCdEfGhIjKlMnOp", ownerName: "Aoife Byrne" };
/** What sign-up makes for that account. */
const FIRST = "ws-2abcdefghijk";
const LATER = "ws-11111111-1111-4111-8111-1111113f2b8c";

test("only what sign-up calls a first project counts as no name", () => {
  for (const [id, name, expected] of [
    [FIRST, "Personal", true],
    [LATER, " Personal ", true],
    [LATER, "", true],
    [FIRST, "Aoife Byrne", true],
    // The same words on a project they made themselves are the name they chose.
    [LATER, "Aoife Byrne", false],
    [FIRST, "Conor Walsh", false],
    [FIRST, "Aoife & Conor", false],
    [FIRST, "Personal training", false],
  ] as const) {
    assert.equal(hasNoName({ id, name }, OWNER), expected, `${id} ${name}`);
  }
  assert.equal(hasNoName({ id: FIRST, name: "Aoife Byrne" }, { ownerClerkId: null, ownerName: null }), false);

  const wedding = { ...OWNER, contextType: "wedding", activeDomain: null, templateId: null };
  assert.equal(isUnnamedWedding({ id: FIRST, name: "Personal" }, wedding), true);
  assert.equal(isUnnamedWedding({ id: FIRST, name: "Personal" }, { ...wedding, contextType: "general" }), false);
});

test("a gift code asks what the wedding is called once, and only someone who can say", async () => {
  const f = await freshFileDb();
  try {
    await f.db.insert(users).values([
      { id: "aoife", clerkId: OWNER.ownerClerkId, name: OWNER.ownerName, initials: "AB", color: "fixture" },
      { id: "helper", clerkId: "user_helper", name: "helper@example.test", initials: "HE", color: "fixture" },
    ]);
    await f.db.insert(workspaces).values({ id: FIRST, slug: "personal-2abcdefg", name: "Personal", ownerUserId: "aoife", primaryDate: "2029-06-01" });
    await f.db.insert(workspaceMembers).values([
      { workspaceId: FIRST, userId: "aoife", role: "owner" },
      { workspaceId: FIRST, userId: "helper", role: "member" },
    ]);
    await f.db.insert(compCodes).values({ code: "SYNTHETIC-GIFT", tier: "wedding", durationDays: 548, quantity: 2,
      notes: JSON.stringify({ source_type: "venue_edition", sponsor_slug: "synthetic", sponsor_name: "Synthetic venue" }) });

    const project = assertProjectId(FIRST);
    const open = () => claim(f.db, { code: "SYNTHETIC-GIFT", actorUserId: "aoife", candidateProjectId: FIRST });
    assert.equal((await open()).ok, true);
    assert.deepEqual((await askForName(project, "aoife", f.db)).question, { firstName: "Aoife" });
    assert.equal((await askForName(project, "helper", f.db)).question, null);

    await f.db.update(workspaces).set({ name: "Aoife & Conor" }).where(eq(workspaces.id, FIRST));
    assert.equal((await open()).ok, true);
    assert.deepEqual(await askForName(project, "aoife", f.db), { name: "Aoife & Conor", question: null });
    assert.equal((await f.db.select().from(entitlements)).length, 1);
  } finally {
    f.cleanup();
  }
});

test("a name that doesn't save opens nothing, and nothing typed opens at once", async () => {
  const press = async (typed: string, save: (name: string) => Promise<{ name: string }>) => {
    const seen: string[] = [];
    await saveThenOpen({
      typed,
      firstName: "Aoife",
      save: (name) => { seen.push(`save ${name}`); return save(name); },
      open: (name) => { seen.push(`open ${name}`); },
      failed: () => { seen.push("failed"); },
    });
    return seen;
  };
  const saves = async (name: string) => ({ name });
  assert.deepEqual(await press("Aoife & Conor ", async () => { throw new Error("offline"); }), ["save Aoife & Conor", "failed"]);
  assert.deepEqual(await press("Aoife & Conor ", saves), ["save Aoife & Conor", "open Aoife & Conor"]);
  // Someone named it first: theirs is the one that opens.
  assert.deepEqual(await press("Aoife & C", async () => ({ name: "Aoife & Conor" })), ["save Aoife & C", "open Aoife & Conor"]);
  for (const untouched of ["Aoife & ", "Aoife &", "", "   "]) assert.deepEqual(await press(untouched, saves), ["open null"], untouched);
});
