CREATE TABLE `stats_transfer` (
	`code` text PRIMARY KEY NOT NULL,
	`source` text NOT NULL,
	`expires` integer NOT NULL,
	`claimed_by` text
);
