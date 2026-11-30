CREATE TABLE `community_profile_titles` (
	`profile` text NOT NULL,
	`title` text NOT NULL,
	PRIMARY KEY(`profile`, `title`),
	FOREIGN KEY (`profile`) REFERENCES `community_profiles`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
ALTER TABLE `community_profiles` ADD `title` text;