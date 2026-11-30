CREATE TABLE `omayowa_matches` (
	`id` text PRIMARY KEY NOT NULL,
	`board_id` text NOT NULL,
	`day` text NOT NULL,
	`first` text NOT NULL,
	`second` text NOT NULL,
	`winner` integer,
	`stocks` integer,
	`created` integer NOT NULL,
	`cancelled` integer DEFAULT 0 NOT NULL,
	FOREIGN KEY (`board_id`) REFERENCES `omayowa_boards`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `omayowa_one_active_match` ON `omayowa_matches` (`board_id`) WHERE "omayowa_matches"."winner" IS NULL AND "omayowa_matches"."cancelled"=0;--> statement-breakpoint
CREATE INDEX `omayowa_match_history` ON `omayowa_matches` (`board_id`,`day`,`created`);