CREATE TABLE "reservations" (
	"id" text PRIMARY KEY NOT NULL,
	"venue_id" text NOT NULL,
	"table_id" text,
	"starts_at" timestamp with time zone NOT NULL,
	"duration_minutes" integer NOT NULL,
	"party_size" integer NOT NULL,
	"name" text,
	"phone" text,
	"note" text,
	"status" text DEFAULT 'booked' NOT NULL,
	"seated_at" timestamp with time zone,
	"deposit_pesewas" integer,
	"deposit_status" text,
	"deposit_method" text,
	"deposit_paid_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "reservations_limits" CHECK ("reservations"."duration_minutes" between 30 and 360 and "reservations"."party_size" between 1 and 30),
	CONSTRAINT "reservations_deposit" CHECK (("reservations"."deposit_pesewas" is null) = ("reservations"."deposit_status" is null) and ("reservations"."deposit_pesewas" is null or "reservations"."deposit_pesewas" > 0))
);
--> statement-breakpoint
ALTER TABLE "reservations" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "reservations" ADD CONSTRAINT "reservations_venue_id_venues_id_fk" FOREIGN KEY ("venue_id") REFERENCES "public"."venues"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reservations" ADD CONSTRAINT "reservations_table_id_dining_tables_id_fk" FOREIGN KEY ("table_id") REFERENCES "public"."dining_tables"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "reservations_venue_time" ON "reservations" USING btree ("venue_id","starts_at");