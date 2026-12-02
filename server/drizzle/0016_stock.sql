CREATE TABLE "ingredients" (
	"id" text PRIMARY KEY NOT NULL,
	"venue_id" text NOT NULL,
	"name" text NOT NULL,
	"unit" text NOT NULL,
	"on_hand_milli" integer DEFAULT 0 NOT NULL,
	"low_at_milli" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "ingredients_amounts" CHECK ("ingredients"."on_hand_milli" >= 0 and ("ingredients"."low_at_milli" is null or "ingredients"."low_at_milli" >= 0))
);
--> statement-breakpoint
ALTER TABLE "ingredients" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "recipe_lines" (
	"venue_id" text NOT NULL,
	"menu_item_id" text NOT NULL,
	"ingredient_id" text NOT NULL,
	"amount_milli" integer NOT NULL,
	"position" integer NOT NULL,
	CONSTRAINT "recipe_lines_menu_item_id_ingredient_id_pk" PRIMARY KEY("menu_item_id","ingredient_id"),
	CONSTRAINT "recipe_lines_amount" CHECK ("recipe_lines"."amount_milli" > 0)
);
--> statement-breakpoint
ALTER TABLE "recipe_lines" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "stock_changes" (
	"id" text PRIMARY KEY NOT NULL,
	"venue_id" text NOT NULL,
	"ingredient_id" text NOT NULL,
	"kind" text NOT NULL,
	"delta_milli" integer NOT NULL,
	"on_hand_after_milli" integer NOT NULL,
	"note" text,
	"by_name" text,
	"order_id" text,
	"order_number" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "stock_changes" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "ingredients" ADD CONSTRAINT "ingredients_venue_id_venues_id_fk" FOREIGN KEY ("venue_id") REFERENCES "public"."venues"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recipe_lines" ADD CONSTRAINT "recipe_lines_venue_id_venues_id_fk" FOREIGN KEY ("venue_id") REFERENCES "public"."venues"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recipe_lines" ADD CONSTRAINT "recipe_lines_menu_item_id_menu_items_id_fk" FOREIGN KEY ("menu_item_id") REFERENCES "public"."menu_items"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recipe_lines" ADD CONSTRAINT "recipe_lines_ingredient_id_ingredients_id_fk" FOREIGN KEY ("ingredient_id") REFERENCES "public"."ingredients"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stock_changes" ADD CONSTRAINT "stock_changes_venue_id_venues_id_fk" FOREIGN KEY ("venue_id") REFERENCES "public"."venues"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stock_changes" ADD CONSTRAINT "stock_changes_ingredient_id_ingredients_id_fk" FOREIGN KEY ("ingredient_id") REFERENCES "public"."ingredients"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "ingredients_venue" ON "ingredients" USING btree ("venue_id");--> statement-breakpoint
CREATE INDEX "recipe_lines_venue" ON "recipe_lines" USING btree ("venue_id");--> statement-breakpoint
CREATE INDEX "stock_changes_ingredient" ON "stock_changes" USING btree ("ingredient_id","created_at");--> statement-breakpoint
CREATE INDEX "stock_changes_order" ON "stock_changes" USING btree ("order_id");