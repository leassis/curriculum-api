ALTER TABLE "curriculum_api"."mcp_tokens" ADD COLUMN "label" text DEFAULT 'Default' NOT NULL;--> statement-breakpoint
ALTER TABLE "curriculum_api"."mcp_tokens" ALTER COLUMN "label" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "curriculum_api"."mcp_tokens" ADD COLUMN "token_prefix" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "curriculum_api"."mcp_tokens" ADD COLUMN "use_count" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "curriculum_api"."mcp_tokens" ADD COLUMN "revoked_at" timestamp with time zone;--> statement-breakpoint
CREATE UNIQUE INDEX "mcp_tokens_token_hash_idx" ON "curriculum_api"."mcp_tokens" USING btree ("token_hash");--> statement-breakpoint
ALTER TABLE "curriculum_api"."mcp_tokens" ADD CONSTRAINT "mcp_tokens_label_length" CHECK (char_length("curriculum_api"."mcp_tokens"."label") between 1 and 80);