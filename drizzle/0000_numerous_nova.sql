CREATE TABLE `logger_results` (
	`owner` text NOT NULL,
	`run_id` text NOT NULL,
	`finished` integer NOT NULL,
	`status` text NOT NULL,
	`elapsed` integer NOT NULL,
	PRIMARY KEY(`owner`, `run_id`)
);
--> statement-breakpoint
CREATE TABLE `logger_runs` (
	`seq` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`owner` text NOT NULL,
	`run_id` text NOT NULL,
	`started` integer NOT NULL,
	`output` text NOT NULL,
	`logger_count` integer NOT NULL,
	`readings` integer NOT NULL,
	`demo` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `runs_history` ON `logger_runs` (`owner`,`seq`);--> statement-breakpoint
CREATE UNIQUE INDEX `runs_id` ON `logger_runs` (`owner`,`run_id`);