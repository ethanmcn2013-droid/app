import assert from "node:assert/strict";
import { test } from "node:test";
import { freshMemoryDb } from "./memory-test-db";
import { meta, users, workspaces } from "./schema";
import { readProjectMetaWith } from "./wedding-day";
import { readGuestWeddingDayWith, readWeddingProjectWith } from "@/server/wedding/guests";

/** Weddings saved before both dates were written together, against the real schema. */
async function seeded() {
  const local = await freshMemoryDb();
  await local.db.insert(users).values({ id: "owner", clerkId: "owner", initials: "FX", color: "fixture" });
  const project = (id: string, values: Partial<typeof workspaces.$inferInsert>) =>
    local.db.insert(workspaces).values({ id, slug: id, name: id, ownerUserId: "owner", ...values });
  await project("on-timeline", { activeDomain: "wedding" });
  await project("at-sign-up", { contextType: "wedding", primaryDate: "2027-06-12", primaryDateLabel: "Wedding" });
  await project("no-date", { contextType: "wedding" });
  await project("cleared-on-form", { contextType: "wedding", primaryDateLabel: "Wedding date" });
  await project("exams", { activeDomain: "student", primaryDate: "2027-05-10", primaryDateLabel: "Exams" });
  await local.db.insert(meta).values([
    { key: "project-target-date:on-timeline", value: "2027-09-18" },
    { key: "project-status:on-timeline", value: "on-track" },
    { key: "project-target-date:no-date", value: "" },
    { key: "project-target-date:cleared-on-form", value: "2027-09-18" },
    { key: "project-target-date:exams", value: "2027-06-01" },
  ]);
  return local;
}

test("Home, Guests, Seating and Money show a day that was only said on the Timeline", async () => {
  const { client, db } = await seeded();
  try {
    assert.deepEqual(await readWeddingProjectWith(db, "on-timeline"), { isWedding: true, date: "2027-09-18", dateLabel: null });
    assert.deepEqual(await readWeddingProjectWith(db, "at-sign-up"), { isWedding: true, date: "2027-06-12", dateLabel: "Wedding" });
    assert.equal((await readWeddingProjectWith(db, "no-date")).date, null);
    assert.deepEqual(await readWeddingProjectWith(db, "exams"), { isWedding: false, date: "2027-05-10", dateLabel: "Exams" });
  } finally { client.close(); }
});

test("guests never read a day the couple cleared on the gift's form, though its target was left behind", async () => {
  const { client, db } = await seeded();
  try {
    assert.equal((await readWeddingProjectWith(db, "cleared-on-form")).date, "2027-09-18");
    assert.equal(await readGuestWeddingDayWith(db, "cleared-on-form"), null);
    assert.equal(await readGuestWeddingDayWith(db, "on-timeline"), "2027-09-18");
    assert.equal(await readGuestWeddingDayWith(db, "at-sign-up"), "2027-06-12");
  } finally { client.close(); }
});

test("the lists of Projects show a wedding date that was only given at sign-up", async () => {
  const { client, db } = await seeded();
  try {
    const ids = ["on-timeline", "at-sign-up", "no-date", "exams"];
    const rows = await readProjectMetaWith(db, ids, ids.flatMap((id) => [`project-target-date:${id}`, `project-status:${id}`]));
    assert.deepEqual(Object.fromEntries(rows.map((row) => [row.key, row.value])), {
      "project-target-date:on-timeline": "2027-09-18",
      "project-status:on-timeline": "on-track",
      "project-target-date:at-sign-up": "2027-06-12",
      "project-target-date:exams": "2027-06-01",
    });
  } finally { client.close(); }
});
