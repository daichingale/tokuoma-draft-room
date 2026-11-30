CREATE TABLE `gacha_draws` (
	`player` text NOT NULL,
	`request` text NOT NULL,
	`item` text NOT NULL,
	`free_day` text,
	PRIMARY KEY(`player`, `request`)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `gacha_draws_player_free_day` ON `gacha_draws` (`player`,`free_day`);--> statement-breakpoint
CREATE UNIQUE INDEX `gacha_draws_player_item` ON `gacha_draws` (`player`,`item`);--> statement-breakpoint
CREATE TABLE `gacha_equipment` (
	`player` text NOT NULL,
	`category` text NOT NULL,
	`item` text NOT NULL,
	PRIMARY KEY(`player`, `category`)
);
--> statement-breakpoint
CREATE TABLE `gacha_participation` (
	`player` text NOT NULL,
	`mode` text NOT NULL,
	`event` text NOT NULL,
	PRIMARY KEY(`player`, `mode`, `event`)
);
