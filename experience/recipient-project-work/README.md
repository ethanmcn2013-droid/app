# Recipient project work

This fixture repairs and verifies the two reproduced January recipient-entry
defects: authorized B was withheld by ambient A on the V3 Tasks route, and My work
hid later/undated assignments behind project setup.

Run from the App root with its pinned dependencies:

```sh
node --test experience/recipient-project-work/server.test.cjs
node --test src/server/projects/route-authz-contract.test.mjs
node experience/recipient-project-work/route-browser.mjs
```

The existing default `test` gate runs `route-authz-contract.test.mjs`, which imports
the behavioral SQLite scenarios. Selector coverage is in the already registered
`src/lib/tasks/dayparts.test.ts`. No new package registration is needed.

The server scenarios execute the actual page functions, the wedding lookup, the
membership queries, the forwarder for old addresses, the persisted task read
projection, the My work component and its empty overlay. The runtime mount is real;
its shell is a leaf adapter here, so its explicit project argument is checked,
not described as a complete Next request. Request identity, cookies and rendering
contexts are fixture adapters. Each test creates fresh file-backed SQLite from
the committed App migrations, under ignored `experience/output/recipient-project-work/stores`, and closes the connection. Files
remain disposable because Windows libSQL may retain a lock until process exit.

The browser command renders the actual pages inside the actual shell with the
current App Tailwind/CSS/tokens. Its loopback server executes real authorization,
SQLite reads and redirects. The router is an explicit fixture adapter. External
browser requests are blocked. Receipts, input source hashes and screenshots go to
ignored `experience/output/recipient-project-work`. This is focused route evidence,
not a full Next browser or human comprehension test. Stage 2's continuous writer
proof is separate.

Since 24 December 2026 the wedding is in the path, `/{wedding}/tasks/{task}`, and a
page opens that one and no other: whichever was chosen last, and with Active
Project on or off. A wedding the reader is not in, one that does not exist and one
they have left give the same page, before any content query. An old address
(`/app/task/[id]`, `?workspaceId=`) goes through the forwarder in one step, to the
task's own project when it names a task. Archived projects and tasks stay readable.
No GET writes an active-project cookie. My work's empty-owner add-task intent is
retained, while this personal projection never offers the destructive
project-reset starter pack. No role or entitlement policy changes.

The original 88-check review and its bug-observation fixtures are retained in the
task's `outputs/final-journey-e9f10184` and
`outputs/final-journey-gap-assessment-e9f10184.md`; their assertions of the old
failure are not counted as successful journeys.
