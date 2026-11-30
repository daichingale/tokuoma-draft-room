CREATE TABLE `omayowa_boards` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`owner` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `omayowa_entries` (
	`id` text PRIMARY KEY NOT NULL,
	`board_id` text NOT NULL,
	`day` text NOT NULL,
	`player` text NOT NULL,
	`source` text NOT NULL,
	`points` integer NOT NULL,
	`note` text NOT NULL,
	`created` integer NOT NULL,
	`voided` integer DEFAULT 0 NOT NULL,
	FOREIGN KEY (`board_id`) REFERENCES `omayowa_boards`(`id`) ON UPDATE no action ON DELETE no action
);
