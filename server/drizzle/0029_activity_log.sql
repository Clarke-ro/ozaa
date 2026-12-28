CREATE TABLE "activity_log" (
	"id" text PRIMARY KEY NOT NULL,
	"venue_id" text NOT NULL,
	"category" text NOT NULL,
	"action" text NOT NULL,
	"title" text NOT NULL,
	"detail" text,
	"actor_type" text NOT NULL,
	"actor_id" text,
	"actor_name" text,
	"actor_role" text,
	"target_type" text,
	"target_id" text,
	"amount_pesewas" integer,
	"table_code" text,
	"order_number" integer,
	"visible_after" timestamp with time zone,
	"occurred_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "activity_log" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "activity_log" ADD CONSTRAINT "activity_log_venue_id_venues_id_fk" FOREIGN KEY ("venue_id") REFERENCES "public"."venues"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "activity_log_venue_time" ON "activity_log" USING btree ("venue_id","occurred_at","id");--> statement-breakpoint
CREATE INDEX "activity_log_venue_cat_time" ON "activity_log" USING btree ("venue_id","category","occurred_at");--> statement-breakpoint
DROP TABLE IF EXISTS "notification_reads";--> statement-breakpoint
DROP TABLE IF EXISTS "notifications";
