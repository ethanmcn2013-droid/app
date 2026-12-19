-- Wedding tools: the guest list, money and seating made real.
-- Additive only. Every new table belongs to one Project and cascades with it.
CREATE TABLE `wedding_settings` (
  `workspace_id` text PRIMARY KEY NOT NULL REFERENCES `workspaces`(`id`) ON DELETE CASCADE,
  `currency` text DEFAULT 'EUR' NOT NULL,
  `meals_on` integer DEFAULT false NOT NULL,
  `dinner_places` integer,
  `reply_by` text,
  `venue` text,
  `place` text,
  `ceremony_time` text,
  `evening_time` text,
  `budget_cents` integer,
  `updated_at` integer NOT NULL,
  CONSTRAINT "wedding_settings_currency" CHECK("currency" IN ('EUR', 'GBP')),
  CONSTRAINT "wedding_settings_places" CHECK("dinner_places" IS NULL OR "dinner_places" BETWEEN 1 AND 2000),
  CONSTRAINT "wedding_settings_budget" CHECK("budget_cents" IS NULL OR "budget_cents" BETWEEN 0 AND 100000000000)
);
--> statement-breakpoint
ALTER TABLE `wedding_households` ADD `looking_after` text;
--> statement-breakpoint
ALTER TABLE `wedding_households` ADD `last_reminder` text;
--> statement-breakpoint
ALTER TABLE `wedding_households` ADD `reply_via` text;
--> statement-breakpoint
ALTER TABLE `wedding_households` ADD `reply_token_hash` text;
--> statement-breakpoint
ALTER TABLE `wedding_households` ADD `reply_link_at` integer;
--> statement-breakpoint
ALTER TABLE `wedding_households` ADD `reply_note` text;
--> statement-breakpoint
ALTER TABLE `wedding_households` ADD `replied_at` integer;
--> statement-breakpoint
CREATE UNIQUE INDEX `idx_wedding_households_reply_token` ON `wedding_households` (`reply_token_hash`);
--> statement-breakpoint
CREATE TABLE `wedding_costs` (
  `id` text PRIMARY KEY NOT NULL,
  `workspace_id` text NOT NULL REFERENCES `workspaces`(`id`) ON DELETE CASCADE,
  `name` text NOT NULL,
  `category` text NOT NULL,
  `state` text DEFAULT 'estimate' NOT NULL,
  `amount_cents` integer DEFAULT 0 NOT NULL,
  `supplier` text,
  `phone` text,
  `email` text,
  `looking_after` text,
  `hours` text,
  `note` text,
  `per_adult_cents` integer,
  `per_child_cents` integer,
  `sort_order` integer DEFAULT 0 NOT NULL,
  `created_at` integer NOT NULL,
  `updated_at` integer NOT NULL,
  CONSTRAINT "wedding_cost_state" CHECK("state" IN ('estimate', 'booked', 'set_aside')),
  CONSTRAINT "wedding_cost_name" CHECK(length("name") BETWEEN 1 AND 120),
  CONSTRAINT "wedding_cost_amount" CHECK("amount_cents" BETWEEN 0 AND 100000000000)
);
--> statement-breakpoint
CREATE INDEX `idx_wedding_costs_workspace` ON `wedding_costs` (`workspace_id`);
--> statement-breakpoint
CREATE TABLE `wedding_payments` (
  `id` text PRIMARY KEY NOT NULL,
  `workspace_id` text NOT NULL REFERENCES `workspaces`(`id`) ON DELETE CASCADE,
  `cost_id` text NOT NULL REFERENCES `wedding_costs`(`id`) ON DELETE CASCADE,
  `label` text NOT NULL,
  `amount_cents` integer NOT NULL,
  `due` text,
  `paid` text,
  `recorded_by` text,
  `sort_order` integer DEFAULT 0 NOT NULL,
  `created_at` integer NOT NULL,
  `updated_at` integer NOT NULL,
  CONSTRAINT "wedding_payment_amount" CHECK("amount_cents" BETWEEN 0 AND 100000000000)
);
--> statement-breakpoint
CREATE INDEX `idx_wedding_payments_workspace` ON `wedding_payments` (`workspace_id`);
--> statement-breakpoint
CREATE INDEX `idx_wedding_payments_cost` ON `wedding_payments` (`cost_id`);
--> statement-breakpoint
CREATE TABLE `wedding_quotes` (
  `id` text PRIMARY KEY NOT NULL,
  `workspace_id` text NOT NULL REFERENCES `workspaces`(`id`) ON DELETE CASCADE,
  `cost_id` text NOT NULL REFERENCES `wedding_costs`(`id`) ON DELETE CASCADE,
  `supplier` text NOT NULL,
  `amount_cents` integer NOT NULL,
  `note` text,
  `created_at` integer NOT NULL,
  CONSTRAINT "wedding_quote_amount" CHECK("amount_cents" BETWEEN 0 AND 100000000000)
);
--> statement-breakpoint
CREATE INDEX `idx_wedding_quotes_workspace` ON `wedding_quotes` (`workspace_id`);
--> statement-breakpoint
CREATE TABLE `wedding_sources` (
  `id` text PRIMARY KEY NOT NULL,
  `workspace_id` text NOT NULL REFERENCES `workspaces`(`id`) ON DELETE CASCADE,
  `name` text NOT NULL,
  `promised_cents` integer DEFAULT 0 NOT NULL,
  `arrived_cents` integer DEFAULT 0 NOT NULL,
  `arrives` text,
  `covers` text,
  `covers_cost_id` text,
  `sort_order` integer DEFAULT 0 NOT NULL,
  `created_at` integer NOT NULL,
  `updated_at` integer NOT NULL,
  CONSTRAINT "wedding_source_amounts" CHECK("promised_cents" BETWEEN 0 AND 100000000000 AND "arrived_cents" BETWEEN 0 AND 100000000000)
);
--> statement-breakpoint
CREATE INDEX `idx_wedding_sources_workspace` ON `wedding_sources` (`workspace_id`);
--> statement-breakpoint
CREATE TABLE `wedding_tables` (
  `id` text PRIMARY KEY NOT NULL,
  `workspace_id` text NOT NULL REFERENCES `workspaces`(`id`) ON DELETE CASCADE,
  `number` integer NOT NULL,
  `name` text NOT NULL,
  `shape` text DEFAULT 'round' NOT NULL,
  `places` integer NOT NULL,
  `x` real DEFAULT 0.5 NOT NULL,
  `y` real DEFAULT 0.5 NOT NULL,
  `one_side` integer DEFAULT false NOT NULL,
  `created_at` integer NOT NULL,
  `updated_at` integer NOT NULL,
  CONSTRAINT "wedding_table_shape" CHECK("shape" IN ('round', 'long')),
  CONSTRAINT "wedding_table_places" CHECK("places" BETWEEN 1 AND 60)
);
--> statement-breakpoint
CREATE INDEX `idx_wedding_tables_workspace` ON `wedding_tables` (`workspace_id`);
--> statement-breakpoint
-- A seat holds a guest id, or `couple:<user id>` for one of the couple, who
-- are members rather than guests. So it carries no reference to
-- wedding_guests: reads drop a seat whose person has left the list.
CREATE TABLE `wedding_seats` (
  `workspace_id` text NOT NULL REFERENCES `workspaces`(`id`) ON DELETE CASCADE,
  `person_id` text NOT NULL,
  `table_id` text NOT NULL REFERENCES `wedding_tables`(`id`) ON DELETE CASCADE,
  `position` integer DEFAULT 0 NOT NULL,
  PRIMARY KEY(`workspace_id`, `person_id`)
);
--> statement-breakpoint
CREATE INDEX `idx_wedding_seats_workspace` ON `wedding_seats` (`workspace_id`);
--> statement-breakpoint
CREATE TABLE `wedding_seat_rules` (
  `id` text PRIMARY KEY NOT NULL,
  `workspace_id` text NOT NULL REFERENCES `workspaces`(`id`) ON DELETE CASCADE,
  `kind` text NOT NULL,
  `guest_a` text NOT NULL,
  `guest_b` text NOT NULL,
  `created_at` integer NOT NULL,
  CONSTRAINT "wedding_seat_rule_kind" CHECK("kind" IN ('together', 'apart')),
  CONSTRAINT "wedding_seat_rule_pair" CHECK("guest_a" <> "guest_b")
);
--> statement-breakpoint
CREATE INDEX `idx_wedding_seat_rules_workspace` ON `wedding_seat_rules` (`workspace_id`);
