-- Wedding tools: the run sheet, which is the wedding day hour by hour, and the private links to it.
-- Additive only: two new tables. No existing table, row, column or index changes, and code from before this never names them. Each belongs to one Project and goes with it.
-- `more` is what the couple typed, moved, took out and gave away; `live` is what happened on the day, written by whoever holds a link. A row of its own, because the release before writes `wedding_settings`.`more` anew with every save and would lose it.
-- One link for each person it was given to, by the id they have in `more`. `token_hash` finds it, `token_sealed` is the same link, sealed so the couple can copy it again, `off_at` says they turned it off. The secret itself is never here.
CREATE TABLE `wedding_run` (
  `workspace_id` text PRIMARY KEY NOT NULL REFERENCES `workspaces`(`id`) ON DELETE CASCADE,
  `more` text,
  `live` text,
  `updated_by` text NOT NULL,
  `updated_at` integer NOT NULL,
  CONSTRAINT "wedding_run_more" CHECK("more" IS NULL OR (json_valid("more") AND length("more") <= 600000)),
  CONSTRAINT "wedding_run_live" CHECK("live" IS NULL OR (json_valid("live") AND length("live") <= 40000))
);
--> statement-breakpoint
CREATE TABLE `wedding_run_links` (
  `workspace_id` text NOT NULL REFERENCES `workspaces`(`id`) ON DELETE CASCADE,
  `person_id` text NOT NULL,
  `token_hash` text,
  `token_sealed` text,
  `made_at` integer NOT NULL,
  `off_at` integer,
  `opened_at` integer,
  PRIMARY KEY(`workspace_id`, `person_id`),
  CONSTRAINT "wedding_run_link_person" CHECK(length("person_id") BETWEEN 1 AND 80),
  CONSTRAINT "wedding_run_link_hash" CHECK("token_hash" IS NULL OR length("token_hash") = 64)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `idx_wedding_run_links_token` ON `wedding_run_links` (`token_hash`);
