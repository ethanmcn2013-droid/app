ALTER TABLE `timeline_date_photos` ADD `slot` integer DEFAULT 0 NOT NULL CONSTRAINT "ck_timeline_date_photos_slot" CHECK("slot" BETWEEN 0 AND 2);
--> statement-breakpoint
ALTER TABLE `timeline_date_photos` ADD `sort_order` integer DEFAULT 0 NOT NULL;
--> statement-breakpoint
DROP INDEX `uq_timeline_date_photos_ready`;
--> statement-breakpoint
CREATE UNIQUE INDEX `uq_timeline_date_photos_slot` ON `timeline_date_photos` (`workspace_slug`,`node_id`,`slot`) WHERE state = 'ready';
--> statement-breakpoint
CREATE INDEX `idx_timeline_date_photos_date` ON `timeline_date_photos` (`workspace_slug`,`node_id`,`state`,`sort_order`);
