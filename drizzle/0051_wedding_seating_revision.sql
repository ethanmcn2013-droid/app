-- Seating: a revision for the whole plan, so a save made from an older copy is refused. Additive; nothing existing changes.
ALTER TABLE `wedding_settings` ADD `seating_revision` integer DEFAULT 0 NOT NULL;
--> statement-breakpoint
ALTER TABLE `wedding_settings` ADD `seating_by` text;
