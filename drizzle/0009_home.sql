-- Supplies is now called Home, and includes furniture.
UPDATE "transactions" SET "choice" = 'Home' WHERE "choice" = 'Supplies';
--> statement-breakpoint
UPDATE "rules" SET "category" = 'Home' WHERE "category" = 'Supplies';
