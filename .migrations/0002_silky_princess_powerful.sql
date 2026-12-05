CREATE TABLE `memories` (
	`id` text PRIMARY KEY NOT NULL,
	`harness` text NOT NULL,
	`agent` text NOT NULL,
	`key` text NOT NULL,
	`kind` text DEFAULT 'fact' NOT NULL,
	`value` text NOT NULL,
	`tags` text,
	`confidence` real,
	`source_work_order_id` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	CONSTRAINT "memories_kind" CHECK("memories"."kind" IN ('fact', 'preference', 'profile', 'procedure', 'note'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `idx_memories_scope_key` ON `memories` (`harness`,`agent`,`key`);--> statement-breakpoint
CREATE INDEX `idx_memories_scope` ON `memories` (`harness`,`agent`);--> statement-breakpoint
CREATE INDEX `idx_memories_scope_kind` ON `memories` (`harness`,`agent`,`kind`);