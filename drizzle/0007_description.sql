ALTER TABLE "transactions" ADD COLUMN "description" text;--> statement-breakpoint
-- Makes the next update read everything again, to fill this in for past transactions.
UPDATE "connections" SET "cursor" = NULL;
