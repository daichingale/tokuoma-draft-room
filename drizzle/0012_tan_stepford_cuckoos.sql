CREATE TABLE `community_diaries` (
	`id` text PRIMARY KEY NOT NULL,
	`author` text NOT NULL,
	`room` text NOT NULL,
	`round` integer NOT NULL,
	`card` text NOT NULL,
	`body` text NOT NULL,
	`created` integer NOT NULL,
	FOREIGN KEY (`author`) REFERENCES `community_profiles`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `community_diaries_author_round` ON `community_diaries` (`author`,`room`,`round`);--> statement-breakpoint
CREATE INDEX `community_diaries_created` ON `community_diaries` (`created`);--> statement-breakpoint
CREATE TABLE `community_introductions` (
	`author` text NOT NULL,
	`target` text NOT NULL,
	`body` text NOT NULL,
	`approved` integer DEFAULT 0 NOT NULL,
	PRIMARY KEY(`author`, `target`),
	FOREIGN KEY (`author`) REFERENCES `community_profiles`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`target`) REFERENCES `community_profiles`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `community_introductions_target` ON `community_introductions` (`target`);--> statement-breakpoint
CREATE TABLE `community_profiles` (
	`id` text PRIMARY KEY NOT NULL,
	`owner` text NOT NULL,
	`name` text NOT NULL,
	`bio` text NOT NULL,
	`room_key` text,
	`visits` integer DEFAULT 0 NOT NULL,
	`milestones` text DEFAULT '[]' NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `community_profiles_owner_unique` ON `community_profiles` (`owner`);--> statement-breakpoint
CREATE UNIQUE INDEX `community_profiles_room_key_unique` ON `community_profiles` (`room_key`);--> statement-breakpoint
CREATE TABLE `community_visits` (
	`key` text PRIMARY KEY NOT NULL,
	`day` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `community_visits_day` ON `community_visits` (`day`);