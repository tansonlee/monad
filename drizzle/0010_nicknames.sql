ALTER TABLE "rules" ALTER COLUMN "category" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "rules" ADD COLUMN "nickname" text;--> statement-breakpoint
ALTER TABLE "transactions" ADD COLUMN "nickname" text;