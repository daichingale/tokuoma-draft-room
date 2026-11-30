CREATE TABLE `omayowa_finals` (
	`board_id` text NOT NULL,
	`day` text NOT NULL,
	`close_id` text NOT NULL,
	`phase` text DEFAULT 'closed' NOT NULL,
	`chicken` text,
	`stake` integer,
	PRIMARY KEY(`board_id`, `day`),
	FOREIGN KEY (`board_id`) REFERENCES `omayowa_boards`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
ALTER TABLE `omayowa_matches` ADD `kind` text DEFAULT 'regular' NOT NULL;