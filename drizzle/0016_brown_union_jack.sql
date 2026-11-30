CREATE TABLE `community_friends` (
	`profile` text NOT NULL,
	`friend` text NOT NULL,
	`created` integer NOT NULL,
	PRIMARY KEY(`profile`, `friend`),
	FOREIGN KEY (`profile`) REFERENCES `community_profiles`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`friend`) REFERENCES `community_profiles`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `community_friends_friend` ON `community_friends` (`friend`);