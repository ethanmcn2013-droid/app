import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { dirname } from "node:path";
import { setTimeout as wait } from "node:timers/promises";
import { test } from "node:test";

/** Every run once left its databases in the temp folder. In one day that came to four gigabytes. */
test("a database that a test opened on the disk is gone when its run is over", async () => {
  const run = spawnSync(process.execPath, ["--import", "tsx", "-e", `
    import("./src/server/db/memory-test-db.ts").then(async ({ testFolder }) => {
      const { createClient } = await import("@libsql/client");
      const folder = testFolder();
      const client = createClient({ url: require("node:url").pathToFileURL(folder + "/test.db").href });
      await client.execute("create table t (a text)");
      const tx = await client.transaction("write");
      await tx.execute("insert into t values ('a')");
      await tx.commit();
      client.close();
      console.log(folder);
    });`], { encoding: "utf8" });
  const folder = run.stdout.trim();
  assert.match(folder, /signal-file-db-/, run.stderr);
  for (let i = 0; i < 100 && existsSync(dirname(folder)); i++) await wait(100);
  assert.equal(existsSync(dirname(folder)), false);
});
