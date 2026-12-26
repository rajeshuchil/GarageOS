CREATE TABLE "garages" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"slug" text NOT NULL,
	"timezone" text DEFAULT 'Asia/Kolkata' NOT NULL,
	"currency" char(3) DEFAULT 'INR' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "garages_slug_unique" UNIQUE("slug"),
	CONSTRAINT "garages_name_not_blank" CHECK (length(trim("garages"."name")) > 0),
	CONSTRAINT "garages_slug_format" CHECK ("garages"."slug" ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
	CONSTRAINT "garages_currency_format" CHECK ("garages"."currency" ~ '^[A-Z]{3}$')
);
