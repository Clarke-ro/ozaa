CREATE TABLE "photo_studio_jobs" (
	"id" text PRIMARY KEY NOT NULL,
	"venue_id" text NOT NULL,
	"action" text NOT NULL,
	"status" text NOT NULL,
	"completed_count" integer DEFAULT 0 NOT NULL,
	"total_count" integer NOT NULL,
	"items" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"error" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "photo_studio_jobs" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "photo_studio_jobs" ADD CONSTRAINT "photo_studio_jobs_venue_id_venues_id_fk" FOREIGN KEY ("venue_id") REFERENCES "public"."venues"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "photo_studio_jobs_venue_created" ON "photo_studio_jobs" USING btree ("venue_id","created_at");