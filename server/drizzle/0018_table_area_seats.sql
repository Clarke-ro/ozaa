ALTER TABLE "dining_tables" ADD COLUMN "area" text;--> statement-breakpoint
ALTER TABLE "dining_tables" ADD COLUMN "seats" integer;--> statement-breakpoint
ALTER TABLE "dining_tables" ADD CONSTRAINT "dining_tables_seats" CHECK ("dining_tables"."seats" is null or "dining_tables"."seats" between 1 and 20);