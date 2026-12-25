CREATE TABLE "journal" (
	"day" date PRIMARY KEY NOT NULL,
	"prompt" text DEFAULT '' NOT NULL,
	"text" text DEFAULT '' NOT NULL,
	"ratings" jsonb DEFAULT '{}'::jsonb NOT NULL
);
