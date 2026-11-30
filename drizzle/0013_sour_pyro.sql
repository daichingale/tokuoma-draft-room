CREATE TABLE `community_discord_accounts` (
	`discord_id` text PRIMARY KEY NOT NULL,
	`owner` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `community_discord_accounts_owner_unique` ON `community_discord_accounts` (`owner`);--> statement-breakpoint
CREATE TABLE `community_discord_sessions` (
	`token` text PRIMARY KEY NOT NULL,
	`owner` text NOT NULL,
	`expires` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `community_discord_sessions_expires` ON `community_discord_sessions` (`expires`);