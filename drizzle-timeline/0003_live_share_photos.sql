CREATE TABLE `timeline_share_links` (
	`share_id` text PRIMARY KEY NOT NULL,
	`sealed_token` text NOT NULL,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL,
	FOREIGN KEY (`share_id`) REFERENCES `audience_shares`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `timeline_guest_news` (
	`id` text PRIMARY KEY NOT NULL,
	`publication_id` text NOT NULL,
	`node_id` text NOT NULL,
	`kind` text NOT NULL,
	`title` text NOT NULL,
	`from_date` text,
	`to_date` text,
	`state` text DEFAULT 'open' NOT NULL,
	`subject` text,
	`body` text,
	`recipient_count` integer,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL,
	`sent_at` integer,
	FOREIGN KEY (`publication_id`) REFERENCES `timeline_publications`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "ck_timeline_guest_news_kind" CHECK("timeline_guest_news"."kind" IN ('date', 'photos')),
	CONSTRAINT "ck_timeline_guest_news_state" CHECK("timeline_guest_news"."state" IN ('open', 'sent', 'dismissed')),
	CONSTRAINT "ck_timeline_guest_news_sent_at" CHECK(("timeline_guest_news"."state" = 'sent') = ("timeline_guest_news"."sent_at" IS NOT NULL)),
	CONSTRAINT "ck_timeline_guest_news_recipients" CHECK("timeline_guest_news"."recipient_count" IS NULL OR "timeline_guest_news"."recipient_count" >= 0)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `uq_timeline_guest_news_open` ON `timeline_guest_news` (`publication_id`,`node_id`,`kind`) WHERE state = 'open';
--> statement-breakpoint
CREATE INDEX `idx_timeline_guest_news_publication` ON `timeline_guest_news` (`publication_id`,`state`);
--> statement-breakpoint
CREATE TABLE `timeline_date_photos` (
	`id` text PRIMARY KEY NOT NULL,
	`workspace_slug` text NOT NULL,
	`project_slug` text NOT NULL,
	`node_id` text NOT NULL,
	`state` text DEFAULT 'pending' NOT NULL,
	`width` integer,
	`height` integer,
	`bytes_large` integer,
	`bytes_small` integer,
	`delete_after` integer,
	`created_at` integer DEFAULT (unixepoch()) NOT NULL,
	`updated_at` integer DEFAULT (unixepoch()) NOT NULL,
	CONSTRAINT "ck_timeline_date_photos_state" CHECK("timeline_date_photos"."state" IN ('pending', 'ready', 'removing')),
	CONSTRAINT "ck_timeline_date_photos_ready" CHECK("timeline_date_photos"."state" <> 'ready' OR (COALESCE("timeline_date_photos"."width", 0) > 0 AND COALESCE("timeline_date_photos"."height", 0) > 0 AND COALESCE("timeline_date_photos"."bytes_large", 0) > 0 AND COALESCE("timeline_date_photos"."bytes_small", 0) > 0))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `uq_timeline_date_photos_ready` ON `timeline_date_photos` (`workspace_slug`,`node_id`) WHERE state = 'ready';
--> statement-breakpoint
CREATE INDEX `idx_timeline_date_photos_plan` ON `timeline_date_photos` (`workspace_slug`,`project_slug`);
--> statement-breakpoint
CREATE INDEX `idx_timeline_date_photos_cleanup` ON `timeline_date_photos` (`state`,`delete_after`);
