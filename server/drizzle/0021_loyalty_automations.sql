CREATE TABLE "loyalty_automation_actions" (
	"id" text PRIMARY KEY NOT NULL,
	"venue_id" text NOT NULL,
	"member_id" text NOT NULL,
	"member_name" text NOT NULL,
	"playbook" text NOT NULL,
	"reason" text NOT NULL,
	"channel" text NOT NULL,
	"reward_label" text NOT NULL,
	"estimated_cost_pesewas" integer DEFAULT 0 NOT NULL,
	"message" text NOT NULL,
	"status" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"decided_at" timestamp with time zone,
	CONSTRAINT "loyalty_automation_actions_cost" CHECK ("loyalty_automation_actions"."estimated_cost_pesewas" >= 0)
);
--> statement-breakpoint
ALTER TABLE "loyalty_automation_actions" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "loyalty_automation_configs" (
	"venue_id" text PRIMARY KEY NOT NULL,
	"settings" jsonb NOT NULL,
	"playbooks" jsonb NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "loyalty_automation_configs" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "loyalty_automation_actions" ADD CONSTRAINT "loyalty_automation_actions_venue_id_venues_id_fk" FOREIGN KEY ("venue_id") REFERENCES "public"."venues"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "loyalty_automation_actions" ADD CONSTRAINT "loyalty_automation_actions_member_id_loyalty_members_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."loyalty_members"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "loyalty_automation_configs" ADD CONSTRAINT "loyalty_automation_configs_venue_id_venues_id_fk" FOREIGN KEY ("venue_id") REFERENCES "public"."venues"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "loyalty_automation_actions_venue" ON "loyalty_automation_actions" USING btree ("venue_id","created_at");--> statement-breakpoint
CREATE INDEX "loyalty_automation_actions_member" ON "loyalty_automation_actions" USING btree ("member_id","created_at");