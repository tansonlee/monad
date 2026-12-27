-- Subscriptions are now part of Bills.
UPDATE "transactions" SET "choice" = 'Bills' WHERE "choice" = 'Subscriptions';
--> statement-breakpoint
UPDATE "rules" SET "category" = 'Bills' WHERE "category" = 'Subscriptions';
