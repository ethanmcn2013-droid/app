-- Wedding tools: what the three new tools keep beyond today's columns, one revision for the whole wedding, and reply links that can be shown again.
-- Additive only. Every new column is nullable or has a default, no existing row, column or index changes, and code from before this never reads or writes them.
-- `more` holds only what no column says. `recent_saves` names the last saves, so one that is sent twice is applied once.
-- `reply_token_hash` stays the live link's hash; `reply_token_sealed` is that link, sealed so the couple can copy it again;
-- `reply_token_hash_before` is a link sent earlier, which goes on working; `reply_link_off_at` says the couple turned the link off.
ALTER TABLE `wedding_settings` ADD `more` text CONSTRAINT `wedding_settings_more` CHECK(`more` IS NULL OR (json_valid(`more`) AND length(`more`) <= 2000000));
--> statement-breakpoint
ALTER TABLE `wedding_settings` ADD `revision` integer DEFAULT 0 NOT NULL;
--> statement-breakpoint
ALTER TABLE `wedding_settings` ADD `recent_saves` text CONSTRAINT `wedding_settings_recent_saves` CHECK(`recent_saves` IS NULL OR (json_valid(`recent_saves`) AND length(`recent_saves`) <= 8000));
--> statement-breakpoint
ALTER TABLE `wedding_households` ADD `more` text CONSTRAINT `wedding_household_more` CHECK(`more` IS NULL OR (json_valid(`more`) AND length(`more`) <= 200000));
--> statement-breakpoint
ALTER TABLE `wedding_households` ADD `reply_token_sealed` text;
--> statement-breakpoint
ALTER TABLE `wedding_households` ADD `reply_token_hash_before` text;
--> statement-breakpoint
ALTER TABLE `wedding_households` ADD `reply_link_off_at` integer;
--> statement-breakpoint
CREATE UNIQUE INDEX `idx_wedding_households_reply_token_before` ON `wedding_households` (`reply_token_hash_before`);
--> statement-breakpoint
ALTER TABLE `wedding_guests` ADD `more` text CONSTRAINT `wedding_guest_more` CHECK(`more` IS NULL OR (json_valid(`more`) AND length(`more`) <= 200000));
--> statement-breakpoint
ALTER TABLE `wedding_costs` ADD `more` text CONSTRAINT `wedding_cost_more` CHECK(`more` IS NULL OR (json_valid(`more`) AND length(`more`) <= 200000));
--> statement-breakpoint
ALTER TABLE `wedding_payments` ADD `more` text CONSTRAINT `wedding_payment_more` CHECK(`more` IS NULL OR (json_valid(`more`) AND length(`more`) <= 200000));
--> statement-breakpoint
ALTER TABLE `wedding_quotes` ADD `more` text CONSTRAINT `wedding_quote_more` CHECK(`more` IS NULL OR (json_valid(`more`) AND length(`more`) <= 200000));
--> statement-breakpoint
ALTER TABLE `wedding_sources` ADD `more` text CONSTRAINT `wedding_source_more` CHECK(`more` IS NULL OR (json_valid(`more`) AND length(`more`) <= 200000));
--> statement-breakpoint
ALTER TABLE `wedding_tables` ADD `more` text CONSTRAINT `wedding_table_more` CHECK(`more` IS NULL OR (json_valid(`more`) AND length(`more`) <= 200000));
