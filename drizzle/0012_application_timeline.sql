CREATE TABLE "curriculum_api"."application_statuses" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"sort_order" integer NOT NULL,
	"archived_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "curriculum_api"."application_updates" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"resume_id" uuid NOT NULL,
	"status_id" uuid NOT NULL,
	"occurred_at" timestamp with time zone NOT NULL,
	"comment" text DEFAULT '' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "application_updates_comment_length" CHECK (char_length("curriculum_api"."application_updates"."comment") <= 2000)
);
--> statement-breakpoint
ALTER TABLE "curriculum_api"."application_updates" ADD CONSTRAINT "application_updates_resume_id_tailored_resumes_id_fk" FOREIGN KEY ("resume_id") REFERENCES "curriculum_api"."tailored_resumes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "curriculum_api"."application_updates" ADD CONSTRAINT "application_updates_status_id_application_statuses_id_fk" FOREIGN KEY ("status_id") REFERENCES "curriculum_api"."application_statuses"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "application_statuses_name_lower_idx" ON "curriculum_api"."application_statuses" USING btree (lower("name"));--> statement-breakpoint
CREATE INDEX "application_updates_resume_occurred_idx" ON "curriculum_api"."application_updates" USING btree ("resume_id","occurred_at" DESC NULLS LAST,"created_at" DESC NULLS LAST);--> statement-breakpoint
INSERT INTO "curriculum_api"."application_statuses" ("name", "sort_order") VALUES
	('Applied', 0),
	('Interview scheduled', 1),
	('Technical interview', 2),
	('Offer', 3),
	('Rejected', 4),
	('Withdrawn', 5);