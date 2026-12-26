CREATE TABLE "customers" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"garage_id" uuid NOT NULL,
	"full_name" text NOT NULL,
	"phone" text NOT NULL,
	"normalized_phone" text NOT NULL,
	"alternate_phone" text DEFAULT '' NOT NULL,
	"normalized_alternate_phone" text DEFAULT '' NOT NULL,
	"email" text DEFAULT '' NOT NULL,
	"address" text DEFAULT '' NOT NULL,
	"city" text DEFAULT '' NOT NULL,
	"state" text DEFAULT '' NOT NULL,
	"postal_code" text DEFAULT '' NOT NULL,
	"notes" text DEFAULT '' NOT NULL,
	"creation_key" uuid NOT NULL,
	"created_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"archived_at" timestamp with time zone,
	CONSTRAINT "customers_name_not_blank" CHECK (length(trim("customers"."full_name")) > 0),
	CONSTRAINT "customers_phone_format" CHECK ("customers"."normalized_phone" ~ '^[+]?[0-9]{8,15}$')
);--> statement-breakpoint
CREATE TABLE "vehicle_odometer_readings" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"garage_id" uuid NOT NULL,
	"vehicle_id" uuid NOT NULL,
	"reading_km" integer NOT NULL,
	"recorded_at" timestamp with time zone NOT NULL,
	"recorded_by" uuid,
	"source" text NOT NULL,
	"notes" text DEFAULT '' NOT NULL,
	"voided_at" timestamp with time zone,
	"voided_by" uuid,
	"void_reason" text DEFAULT '' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "odometer_reading_range" CHECK ("vehicle_odometer_readings"."reading_km" between 0 and 9999999),
	CONSTRAINT "odometer_source" CHECK ("vehicle_odometer_readings"."source" in ('initial', 'manual', 'job_card'))
);--> statement-breakpoint
CREATE TABLE "vehicles" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"garage_id" uuid NOT NULL,
	"customer_id" uuid NOT NULL,
	"registration_number" text NOT NULL,
	"normalized_registration_number" text NOT NULL,
	"manufacturer" text NOT NULL,
	"model" text NOT NULL,
	"variant" text DEFAULT '' NOT NULL,
	"vehicle_type" text NOT NULL,
	"fuel_type" text NOT NULL,
	"manufacturing_year" integer,
	"colour" text DEFAULT '' NOT NULL,
	"chassis_number" text DEFAULT '' NOT NULL,
	"engine_number" text DEFAULT '' NOT NULL,
	"notes" text DEFAULT '' NOT NULL,
	"creation_key" uuid NOT NULL,
	"created_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"archived_at" timestamp with time zone,
	CONSTRAINT "vehicles_registration_format" CHECK ("vehicles"."normalized_registration_number" ~ '^[A-Z0-9]{4,15}$'),
	CONSTRAINT "vehicles_type" CHECK ("vehicles"."vehicle_type" in ('motorcycle', 'scooter', 'car', 'suv', 'commercial', 'electric_two_wheeler', 'other')),
	CONSTRAINT "vehicles_fuel_type" CHECK ("vehicles"."fuel_type" in ('petrol', 'diesel', 'electric', 'cng', 'hybrid', 'other')),
	CONSTRAINT "vehicles_year" CHECK ("vehicles"."manufacturing_year" between 1900 and 2100)
);--> statement-breakpoint
CREATE UNIQUE INDEX "customers_garage_id_idx" ON "customers" USING btree ("garage_id","id");--> statement-breakpoint
CREATE UNIQUE INDEX "customers_garage_creation_key_idx" ON "customers" USING btree ("garage_id","creation_key");--> statement-breakpoint
CREATE INDEX "customers_garage_phone_idx" ON "customers" USING btree ("garage_id","normalized_phone");--> statement-breakpoint
CREATE INDEX "customers_garage_created_idx" ON "customers" USING btree ("garage_id","created_at");--> statement-breakpoint
CREATE INDEX "odometer_vehicle_time_idx" ON "vehicle_odometer_readings" USING btree ("garage_id","vehicle_id","recorded_at");--> statement-breakpoint
CREATE UNIQUE INDEX "vehicles_garage_id_idx" ON "vehicles" USING btree ("garage_id","id");--> statement-breakpoint
CREATE UNIQUE INDEX "vehicles_garage_registration_idx" ON "vehicles" USING btree ("garage_id","normalized_registration_number");--> statement-breakpoint
CREATE UNIQUE INDEX "vehicles_garage_creation_key_idx" ON "vehicles" USING btree ("garage_id","creation_key");--> statement-breakpoint
CREATE INDEX "vehicles_garage_customer_idx" ON "vehicles" USING btree ("garage_id","customer_id");--> statement-breakpoint
CREATE INDEX "vehicles_garage_created_idx" ON "vehicles" USING btree ("garage_id","created_at");--> statement-breakpoint
ALTER TABLE "customers" ADD CONSTRAINT "customers_garage_id_garages_id_fk" FOREIGN KEY ("garage_id") REFERENCES "public"."garages"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "customers" ADD CONSTRAINT "customers_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "vehicle_odometer_readings" ADD CONSTRAINT "vehicle_odometer_readings_garage_id_garages_id_fk" FOREIGN KEY ("garage_id") REFERENCES "public"."garages"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "vehicle_odometer_readings" ADD CONSTRAINT "vehicle_odometer_readings_recorded_by_users_id_fk" FOREIGN KEY ("recorded_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "vehicle_odometer_readings" ADD CONSTRAINT "vehicle_odometer_readings_voided_by_users_id_fk" FOREIGN KEY ("voided_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "vehicle_odometer_readings" ADD CONSTRAINT "odometer_vehicle_same_garage_fk" FOREIGN KEY ("garage_id","vehicle_id") REFERENCES "public"."vehicles"("garage_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "vehicles" ADD CONSTRAINT "vehicles_garage_id_garages_id_fk" FOREIGN KEY ("garage_id") REFERENCES "public"."garages"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "vehicles" ADD CONSTRAINT "vehicles_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "vehicles" ADD CONSTRAINT "vehicles_customer_same_garage_fk" FOREIGN KEY ("garage_id","customer_id") REFERENCES "public"."customers"("garage_id","id") ON DELETE no action ON UPDATE no action;