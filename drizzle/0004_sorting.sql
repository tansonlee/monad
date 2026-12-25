CREATE TABLE "rules" (
	"name" text PRIMARY KEY NOT NULL,
	"category" text NOT NULL
);
--> statement-breakpoint
ALTER TABLE "transactions" ADD COLUMN "choice" text;--> statement-breakpoint
ALTER TABLE "transactions" ADD COLUMN "pays_back" text;--> statement-breakpoint
ALTER TABLE "transactions" ADD CONSTRAINT "transactions_pays_back_transactions_id_fk" FOREIGN KEY ("pays_back") REFERENCES "public"."transactions"("id") ON DELETE set null ON UPDATE no action;