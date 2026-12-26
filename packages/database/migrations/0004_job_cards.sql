CREATE TABLE "job_cards" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"garage_id" uuid NOT NULL,
	"number" integer NOT NULL,
	"vehicle_id" uuid NOT NULL,
	"customer_id" uuid NOT NULL,
	"customer_name" text NOT NULL,
	"customer_phone" text NOT NULL,
	"registration_number" text NOT NULL,
	"manufacturer" text NOT NULL,
	"model" text NOT NULL,
	"odometer_km" integer,
	"service_type" text NOT NULL,
	"priority" text NOT NULL,
	"complaints" text NOT NULL,
	"findings" text DEFAULT '' NOT NULL,
	"status" text DEFAULT 'received' NOT NULL,
	"mechanic_id" uuid,
	"mechanic_name" text,
	"approval_required" boolean DEFAULT false NOT NULL,
	"approved_at" timestamp with time zone,
	"approval_method" text,
	"approval_note" text,
	"approved_by_name" text,
	"expected_delivery_at" timestamp with time zone,
	"received_at" timestamp with time zone DEFAULT now() NOT NULL,
	"started_at" timestamp with time zone,
	"ready_at" timestamp with time zone,
	"delivered_at" timestamp with time zone,
	"cancelled_at" timestamp with time zone,
	"cancellation_reason" text DEFAULT '' NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"creation_key" uuid NOT NULL,
	"created_by" uuid,
	"updated_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "job_cards_number_positive" CHECK ("job_cards"."number" > 0),
	CONSTRAINT "job_cards_status" CHECK ("job_cards"."status" in ('received', 'inspection', 'awaiting_approval', 'in_progress', 'quality_check', 'ready', 'delivered', 'cancelled')),
	CONSTRAINT "job_cards_priority" CHECK ("job_cards"."priority" in ('normal', 'high', 'urgent')),
	CONSTRAINT "job_cards_service_type" CHECK ("job_cards"."service_type" in ('general_service', 'repair', 'inspection', 'other')),
	CONSTRAINT "job_cards_odometer_range" CHECK ("job_cards"."odometer_km" between 0 and 9999999),
	CONSTRAINT "job_cards_delivered_time" CHECK (("job_cards"."status" = 'delivered') = ("job_cards"."delivered_at" is not null) and "job_cards"."delivered_at" >= "job_cards"."received_at"),
	CONSTRAINT "job_cards_cancelled_reason" CHECK (("job_cards"."status" = 'cancelled') = ("job_cards"."cancelled_at" is not null) and ("job_cards"."status" <> 'cancelled' or length(trim("job_cards"."cancellation_reason")) > 0))
);
--> statement-breakpoint
CREATE TABLE "job_counters" (
	"garage_id" uuid PRIMARY KEY NOT NULL,
	"last_number" integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE "job_card_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"garage_id" uuid NOT NULL,
	"job_card_id" uuid NOT NULL,
	"type" text NOT NULL,
	"from_value" text,
	"to_value" text,
	"note" text DEFAULT '' NOT NULL,
	"actor_id" uuid,
	"actor_name" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT clock_timestamp() NOT NULL,
	CONSTRAINT "job_card_events_type" CHECK ("job_card_events"."type" in ('created', 'status', 'assignment', 'approval', 'update', 'task', 'note'))
);
--> statement-breakpoint
CREATE TABLE "job_card_tasks" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"garage_id" uuid NOT NULL,
	"job_card_id" uuid NOT NULL,
	"title" text NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"skip_reason" text DEFAULT '' NOT NULL,
	"position" integer NOT NULL,
	"completed_at" timestamp with time zone,
	"completed_by_name" text,
	"created_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "job_card_tasks_status" CHECK ("job_card_tasks"."status" in ('pending', 'in_progress', 'completed', 'skipped')),
	CONSTRAINT "job_card_tasks_skip_reason" CHECK ("job_card_tasks"."status" <> 'skipped' or length(trim("job_card_tasks"."skip_reason")) > 0)
);
--> statement-breakpoint
CREATE UNIQUE INDEX "job_cards_garage_id_idx" ON "job_cards" USING btree ("garage_id","id");
--> statement-breakpoint
CREATE UNIQUE INDEX "job_cards_garage_number_idx" ON "job_cards" USING btree ("garage_id","number");
--> statement-breakpoint
CREATE UNIQUE INDEX "job_cards_garage_creation_key_idx" ON "job_cards" USING btree ("garage_id","creation_key");
--> statement-breakpoint
CREATE UNIQUE INDEX "job_cards_one_open_per_vehicle_idx" ON "job_cards" USING btree ("garage_id","vehicle_id") WHERE "job_cards"."status" not in ('delivered', 'cancelled');
--> statement-breakpoint
CREATE INDEX "job_cards_garage_status_idx" ON "job_cards" USING btree ("garage_id","status","received_at");
--> statement-breakpoint
CREATE INDEX "job_cards_garage_mechanic_idx" ON "job_cards" USING btree ("garage_id","mechanic_id","status");
--> statement-breakpoint
CREATE INDEX "job_cards_garage_vehicle_idx" ON "job_cards" USING btree ("garage_id","vehicle_id","received_at");
--> statement-breakpoint
CREATE INDEX "job_cards_garage_customer_idx" ON "job_cards" USING btree ("garage_id","customer_id","received_at");
--> statement-breakpoint
CREATE INDEX "job_cards_garage_received_idx" ON "job_cards" USING btree ("garage_id","received_at");
--> statement-breakpoint
CREATE INDEX "job_card_events_card_idx" ON "job_card_events" USING btree ("garage_id","job_card_id","created_at");
--> statement-breakpoint
CREATE INDEX "job_card_tasks_card_idx" ON "job_card_tasks" USING btree ("garage_id","job_card_id","position");
--> statement-breakpoint
ALTER TABLE "job_cards" ADD CONSTRAINT "job_cards_garage_id_garages_id_fk" FOREIGN KEY ("garage_id") REFERENCES "public"."garages"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "job_cards" ADD CONSTRAINT "job_cards_mechanic_id_users_id_fk" FOREIGN KEY ("mechanic_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "job_cards" ADD CONSTRAINT "job_cards_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "job_cards" ADD CONSTRAINT "job_cards_updated_by_users_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "job_cards" ADD CONSTRAINT "job_cards_vehicle_same_garage_fk" FOREIGN KEY ("garage_id","vehicle_id") REFERENCES "public"."vehicles"("garage_id","id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "job_cards" ADD CONSTRAINT "job_cards_customer_same_garage_fk" FOREIGN KEY ("garage_id","customer_id") REFERENCES "public"."customers"("garage_id","id") ON DELETE no action ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "job_counters" ADD CONSTRAINT "job_counters_garage_id_garages_id_fk" FOREIGN KEY ("garage_id") REFERENCES "public"."garages"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "job_card_events" ADD CONSTRAINT "job_card_events_garage_id_garages_id_fk" FOREIGN KEY ("garage_id") REFERENCES "public"."garages"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "job_card_events" ADD CONSTRAINT "job_card_events_actor_id_users_id_fk" FOREIGN KEY ("actor_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "job_card_events" ADD CONSTRAINT "job_card_events_same_garage_fk" FOREIGN KEY ("garage_id","job_card_id") REFERENCES "public"."job_cards"("garage_id","id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "job_card_tasks" ADD CONSTRAINT "job_card_tasks_garage_id_garages_id_fk" FOREIGN KEY ("garage_id") REFERENCES "public"."garages"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "job_card_tasks" ADD CONSTRAINT "job_card_tasks_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "job_card_tasks" ADD CONSTRAINT "job_card_tasks_same_garage_fk" FOREIGN KEY ("garage_id","job_card_id") REFERENCES "public"."job_cards"("garage_id","id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
-- Drizzle cannot describe this: the assigned person must belong to the job's garage. It is checked
-- only when the assignment changes, so history keeps naming people who later leave.
CREATE FUNCTION "job_cards_mechanic_is_member"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.mechanic_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM garage_members m WHERE m.garage_id = NEW.garage_id AND m.user_id = NEW.mechanic_id
  ) THEN
    RAISE foreign_key_violation USING MESSAGE = 'mechanic is not a member of this garage';
  END IF;
  RETURN NEW;
END $$;
--> statement-breakpoint
CREATE TRIGGER "job_cards_mechanic_member" BEFORE INSERT OR UPDATE OF "mechanic_id" ON "job_cards"
FOR EACH ROW EXECUTE FUNCTION "job_cards_mechanic_is_member"();
