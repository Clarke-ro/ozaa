CREATE TABLE "connector_events" (
	"id" text PRIMARY KEY NOT NULL,
	"venue_id" text NOT NULL,
	"channel" text NOT NULL,
	"key" text NOT NULL,
	"received_at" timestamp with time zone NOT NULL,
	CONSTRAINT "connector_events_key" UNIQUE("channel","key")
);
--> statement-breakpoint
ALTER TABLE "connector_events" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "connector_jobs" (
	"id" text PRIMARY KEY NOT NULL,
	"venue_id" text NOT NULL,
	"channel" text NOT NULL,
	"job" jsonb NOT NULL,
	"attempts" integer DEFAULT 0 NOT NULL,
	"next_try_at" timestamp with time zone NOT NULL,
	"last_error" text,
	"done_at" timestamp with time zone,
	"failed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "connector_jobs" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "channel" text DEFAULT 'table' NOT NULL;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "external_ref" text;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "accept_by" timestamp with time zone;--> statement-breakpoint
-- Orders from before channels: pickup and delivery came from the online menu.
UPDATE "orders" SET "channel" = 'online' WHERE "source" <> 'table';--> statement-breakpoint
ALTER TABLE "connector_events" ADD CONSTRAINT "connector_events_venue_id_venues_id_fk" FOREIGN KEY ("venue_id") REFERENCES "public"."venues"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "connector_jobs" ADD CONSTRAINT "connector_jobs_venue_id_venues_id_fk" FOREIGN KEY ("venue_id") REFERENCES "public"."venues"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "connector_jobs_due" ON "connector_jobs" USING btree ("next_try_at") WHERE "connector_jobs"."done_at" is null and "connector_jobs"."failed_at" is null;--> statement-breakpoint
ALTER TABLE "orders" ADD CONSTRAINT "orders_external_ref" UNIQUE("channel","external_ref");