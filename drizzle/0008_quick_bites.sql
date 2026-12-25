-- Takeout is now called Quick bites.
UPDATE "transactions" SET "choice" = 'Quick bites' WHERE "choice" = 'Takeout';
--> statement-breakpoint
UPDATE "rules" SET "category" = 'Quick bites' WHERE "category" = 'Takeout';
