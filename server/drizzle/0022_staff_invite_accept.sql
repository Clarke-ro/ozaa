ALTER TABLE "staff_memberships" ADD COLUMN "needs_accept" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "staff_memberships" ADD COLUMN "invited_name" text;--> statement-breakpoint
ALTER TABLE "staff_users" ADD COLUMN "phone_unverified" boolean DEFAULT false NOT NULL;