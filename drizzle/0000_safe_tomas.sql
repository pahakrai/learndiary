CREATE TYPE "public"."comprehension_level" AS ENUM('poor', 'fair', 'good', 'excellent');--> statement-breakpoint
CREATE TYPE "public"."level_change_reason" AS ENUM('reading_completion', 'assessment_performance', 'manual_adjustment', 'inactivity_decay');--> statement-breakpoint
CREATE TYPE "public"."reading_status" AS ENUM('not_started', 'in_progress', 'completed', 'abandoned');--> statement-breakpoint
CREATE TYPE "public"."recommendation_strategy" AS ENUM('level_based', 'collaborative_filtering', 'content_similarity', 'trending', 'review_suggestion');--> statement-breakpoint
CREATE TABLE "article_tags" (
	"id" text PRIMARY KEY NOT NULL,
	"article_id" text NOT NULL,
	"tag_id" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "articles" (
	"id" text PRIMARY KEY NOT NULL,
	"author_id" text NOT NULL,
	"title" text NOT NULL,
	"content" text NOT NULL,
	"summary" text NOT NULL,
	"level" integer NOT NULL,
	"estimated_reading_minutes" integer NOT NULL,
	"is_published" boolean DEFAULT false NOT NULL,
	"published_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "authors" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"bio" text,
	"email" text,
	"website" text,
	"image_url" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "comprehension_assessments" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"article_id" text NOT NULL,
	"score" real NOT NULL,
	"total_questions" integer NOT NULL,
	"correct_answers" integer NOT NULL,
	"comprehension_level" "comprehension_level" NOT NULL,
	"assessment_data" jsonb,
	"taken_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "elasticsearch_sync_log" (
	"id" text PRIMARY KEY NOT NULL,
	"article_id" text,
	"operation" text NOT NULL,
	"status" text NOT NULL,
	"attempt_count" integer DEFAULT 1 NOT NULL,
	"error_message" text,
	"metadata" jsonb,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"completed_at" timestamp
);
--> statement-breakpoint
CREATE TABLE "reading_sessions" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"article_id" text NOT NULL,
	"started_at" timestamp DEFAULT now() NOT NULL,
	"ended_at" timestamp,
	"duration_seconds" integer,
	"scroll_percentage" real DEFAULT 0 NOT NULL,
	"device_type" text,
	"last_scroll_position" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "tags" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"slug" text NOT NULL,
	"description" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "tags_name_unique" UNIQUE("name"),
	CONSTRAINT "tags_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "user_article_progress" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"article_id" text NOT NULL,
	"status" "reading_status" DEFAULT 'not_started' NOT NULL,
	"total_reading_seconds" integer DEFAULT 0 NOT NULL,
	"max_scroll_percentage" real DEFAULT 0 NOT NULL,
	"completed_at" timestamp,
	"comprehension_level" "comprehension_level",
	"last_read_at" timestamp DEFAULT now() NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "user_article_recommendations" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"article_id" text NOT NULL,
	"score" real NOT NULL,
	"strategy" "recommendation_strategy" NOT NULL,
	"reason" text,
	"metadata" jsonb,
	"generated_at" timestamp DEFAULT now() NOT NULL,
	"expires_at" timestamp
);
--> statement-breakpoint
CREATE TABLE "user_behavior_patterns" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"average_reading_speed_wpm" integer,
	"preferred_reading_times" jsonb,
	"completion_rate" real,
	"average_session_duration_minutes" integer,
	"total_articles_read" integer DEFAULT 0 NOT NULL,
	"total_reading_time_hours" real DEFAULT 0 NOT NULL,
	"last_calculated_at" timestamp DEFAULT now() NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "user_behavior_patterns_user_id_unique" UNIQUE("user_id")
);
--> statement-breakpoint
CREATE TABLE "user_level_history" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"from_level" integer NOT NULL,
	"to_level" integer NOT NULL,
	"reason" "level_change_reason" NOT NULL,
	"context" jsonb,
	"changed_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" text PRIMARY KEY NOT NULL,
	"clerk_id" text NOT NULL,
	"email" text NOT NULL,
	"first_name" text,
	"last_name" text,
	"image_url" text,
	"current_level" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "users_clerk_id_unique" UNIQUE("clerk_id")
);
--> statement-breakpoint
ALTER TABLE "article_tags" ADD CONSTRAINT "article_tags_article_id_articles_id_fk" FOREIGN KEY ("article_id") REFERENCES "public"."articles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "article_tags" ADD CONSTRAINT "article_tags_tag_id_tags_id_fk" FOREIGN KEY ("tag_id") REFERENCES "public"."tags"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "articles" ADD CONSTRAINT "articles_author_id_authors_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."authors"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "comprehension_assessments" ADD CONSTRAINT "comprehension_assessments_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "comprehension_assessments" ADD CONSTRAINT "comprehension_assessments_article_id_articles_id_fk" FOREIGN KEY ("article_id") REFERENCES "public"."articles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "elasticsearch_sync_log" ADD CONSTRAINT "elasticsearch_sync_log_article_id_articles_id_fk" FOREIGN KEY ("article_id") REFERENCES "public"."articles"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reading_sessions" ADD CONSTRAINT "reading_sessions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reading_sessions" ADD CONSTRAINT "reading_sessions_article_id_articles_id_fk" FOREIGN KEY ("article_id") REFERENCES "public"."articles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_article_progress" ADD CONSTRAINT "user_article_progress_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_article_progress" ADD CONSTRAINT "user_article_progress_article_id_articles_id_fk" FOREIGN KEY ("article_id") REFERENCES "public"."articles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_article_recommendations" ADD CONSTRAINT "user_article_recommendations_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_article_recommendations" ADD CONSTRAINT "user_article_recommendations_article_id_articles_id_fk" FOREIGN KEY ("article_id") REFERENCES "public"."articles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_behavior_patterns" ADD CONSTRAINT "user_behavior_patterns_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_level_history" ADD CONSTRAINT "user_level_history_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "article_tags_unique_idx" ON "article_tags" USING btree ("article_id","tag_id");--> statement-breakpoint
CREATE INDEX "article_tags_article_id_idx" ON "article_tags" USING btree ("article_id");--> statement-breakpoint
CREATE INDEX "article_tags_tag_id_idx" ON "article_tags" USING btree ("tag_id");--> statement-breakpoint
CREATE INDEX "articles_author_id_idx" ON "articles" USING btree ("author_id");--> statement-breakpoint
CREATE INDEX "articles_level_idx" ON "articles" USING btree ("level");--> statement-breakpoint
CREATE INDEX "articles_published_idx" ON "articles" USING btree ("is_published","published_at");--> statement-breakpoint
CREATE INDEX "articles_level_published_idx" ON "articles" USING btree ("level","is_published","published_at");--> statement-breakpoint
CREATE INDEX "comprehension_assessments_user_id_idx" ON "comprehension_assessments" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "comprehension_assessments_article_id_idx" ON "comprehension_assessments" USING btree ("article_id");--> statement-breakpoint
CREATE INDEX "comprehension_assessments_taken_at_idx" ON "comprehension_assessments" USING btree ("taken_at");--> statement-breakpoint
CREATE INDEX "elasticsearch_sync_log_article_id_idx" ON "elasticsearch_sync_log" USING btree ("article_id");--> statement-breakpoint
CREATE INDEX "elasticsearch_sync_log_status_idx" ON "elasticsearch_sync_log" USING btree ("status");--> statement-breakpoint
CREATE INDEX "elasticsearch_sync_log_created_at_idx" ON "elasticsearch_sync_log" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "reading_sessions_user_id_idx" ON "reading_sessions" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "reading_sessions_article_id_idx" ON "reading_sessions" USING btree ("article_id");--> statement-breakpoint
CREATE INDEX "reading_sessions_started_at_idx" ON "reading_sessions" USING btree ("started_at");--> statement-breakpoint
CREATE UNIQUE INDEX "user_article_progress_unique_idx" ON "user_article_progress" USING btree ("user_id","article_id");--> statement-breakpoint
CREATE INDEX "user_article_progress_user_status_idx" ON "user_article_progress" USING btree ("user_id","status");--> statement-breakpoint
CREATE INDEX "user_article_progress_article_idx" ON "user_article_progress" USING btree ("article_id");--> statement-breakpoint
CREATE UNIQUE INDEX "user_article_recommendations_unique_idx" ON "user_article_recommendations" USING btree ("user_id","article_id","strategy");--> statement-breakpoint
CREATE INDEX "user_article_recommendations_user_score_idx" ON "user_article_recommendations" USING btree ("user_id","score");--> statement-breakpoint
CREATE INDEX "user_article_recommendations_expires_at_idx" ON "user_article_recommendations" USING btree ("expires_at");--> statement-breakpoint
CREATE INDEX "user_behavior_patterns_user_id_idx" ON "user_behavior_patterns" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "user_level_history_user_id_idx" ON "user_level_history" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "user_level_history_changed_at_idx" ON "user_level_history" USING btree ("changed_at");--> statement-breakpoint
CREATE UNIQUE INDEX "users_clerk_id_idx" ON "users" USING btree ("clerk_id");--> statement-breakpoint
CREATE INDEX "users_current_level_idx" ON "users" USING btree ("current_level");