import { pgTable, index, foreignKey, text, integer, boolean, timestamp, uniqueIndex, unique, real, jsonb, pgEnum } from "drizzle-orm/pg-core"
import { sql } from "drizzle-orm"

export const comprehensionLevel = pgEnum("comprehension_level", ['poor', 'fair', 'good', 'excellent'])
export const levelChangeReason = pgEnum("level_change_reason", ['reading_completion', 'assessment_performance', 'manual_adjustment', 'inactivity_decay'])
export const readingStatus = pgEnum("reading_status", ['not_started', 'in_progress', 'completed', 'abandoned'])
export const recommendationStrategy = pgEnum("recommendation_strategy", ['level_based', 'collaborative_filtering', 'content_similarity', 'trending', 'review_suggestion'])


export const articles = pgTable("articles", {
	id: text().primaryKey().notNull(),
	authorId: text("author_id").notNull(),
	title: text().notNull(),
	content: text().notNull(),
	summary: text().notNull(),
	level: integer().notNull(),
	estimatedReadingMinutes: integer("estimated_reading_minutes").notNull(),
	isPublished: boolean("is_published").default(false).notNull(),
	publishedAt: timestamp("published_at", { mode: 'string' }),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("articles_author_id_idx").using("btree", table.authorId.asc().nullsLast().op("text_ops")),
	index("articles_level_idx").using("btree", table.level.asc().nullsLast().op("int4_ops")),
	index("articles_level_published_idx").using("btree", table.level.asc().nullsLast().op("timestamp_ops"), table.isPublished.asc().nullsLast().op("int4_ops"), table.publishedAt.asc().nullsLast().op("bool_ops")),
	index("articles_published_idx").using("btree", table.isPublished.asc().nullsLast().op("bool_ops"), table.publishedAt.asc().nullsLast().op("bool_ops")),
	foreignKey({
			columns: [table.authorId],
			foreignColumns: [authors.id],
			name: "articles_author_id_authors_id_fk"
		}).onDelete("cascade"),
]);

export const articleTags = pgTable("article_tags", {
	id: text().primaryKey().notNull(),
	articleId: text("article_id").notNull(),
	tagId: text("tag_id").notNull(),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("article_tags_article_id_idx").using("btree", table.articleId.asc().nullsLast().op("text_ops")),
	index("article_tags_tag_id_idx").using("btree", table.tagId.asc().nullsLast().op("text_ops")),
	uniqueIndex("article_tags_unique_idx").using("btree", table.articleId.asc().nullsLast().op("text_ops"), table.tagId.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.articleId],
			foreignColumns: [articles.id],
			name: "article_tags_article_id_articles_id_fk"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.tagId],
			foreignColumns: [tags.id],
			name: "article_tags_tag_id_tags_id_fk"
		}).onDelete("cascade"),
]);

export const tags = pgTable("tags", {
	id: text().primaryKey().notNull(),
	name: text().notNull(),
	slug: text().notNull(),
	description: text(),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	unique("tags_name_unique").on(table.name),
	unique("tags_slug_unique").on(table.slug),
]);

export const authors = pgTable("authors", {
	id: text().primaryKey().notNull(),
	name: text().notNull(),
	bio: text(),
	email: text(),
	website: text(),
	imageUrl: text("image_url"),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { mode: 'string' }).defaultNow().notNull(),
});

export const users = pgTable("users", {
	id: text().primaryKey().notNull(),
	clerkId: text("clerk_id").notNull(),
	email: text().notNull(),
	firstName: text("first_name"),
	lastName: text("last_name"),
	imageUrl: text("image_url"),
	currentLevel: integer("current_level").default(0).notNull(),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	uniqueIndex("users_clerk_id_idx").using("btree", table.clerkId.asc().nullsLast().op("text_ops")),
	index("users_current_level_idx").using("btree", table.currentLevel.asc().nullsLast().op("int4_ops")),
	unique("users_clerk_id_unique").on(table.clerkId),
]);

export const comprehensionAssessments = pgTable("comprehension_assessments", {
	id: text().primaryKey().notNull(),
	userId: text("user_id").notNull(),
	articleId: text("article_id").notNull(),
	score: real().notNull(),
	totalQuestions: integer("total_questions").notNull(),
	correctAnswers: integer("correct_answers").notNull(),
	comprehensionLevel: comprehensionLevel("comprehension_level").notNull(),
	assessmentData: jsonb("assessment_data"),
	takenAt: timestamp("taken_at", { mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("comprehension_assessments_article_id_idx").using("btree", table.articleId.asc().nullsLast().op("text_ops")),
	index("comprehension_assessments_taken_at_idx").using("btree", table.takenAt.asc().nullsLast().op("timestamp_ops")),
	index("comprehension_assessments_user_id_idx").using("btree", table.userId.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.userId],
			foreignColumns: [users.id],
			name: "comprehension_assessments_user_id_users_id_fk"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.articleId],
			foreignColumns: [articles.id],
			name: "comprehension_assessments_article_id_articles_id_fk"
		}).onDelete("cascade"),
]);

export const elasticsearchSyncLog = pgTable("elasticsearch_sync_log", {
	id: text().primaryKey().notNull(),
	articleId: text("article_id"),
	operation: text().notNull(),
	status: text().notNull(),
	attemptCount: integer("attempt_count").default(1).notNull(),
	errorMessage: text("error_message"),
	metadata: jsonb(),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow().notNull(),
	completedAt: timestamp("completed_at", { mode: 'string' }),
}, (table) => [
	index("elasticsearch_sync_log_article_id_idx").using("btree", table.articleId.asc().nullsLast().op("text_ops")),
	index("elasticsearch_sync_log_created_at_idx").using("btree", table.createdAt.asc().nullsLast().op("timestamp_ops")),
	index("elasticsearch_sync_log_status_idx").using("btree", table.status.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.articleId],
			foreignColumns: [articles.id],
			name: "elasticsearch_sync_log_article_id_articles_id_fk"
		}).onDelete("set null"),
]);

export const readingSessions = pgTable("reading_sessions", {
	id: text().primaryKey().notNull(),
	userId: text("user_id").notNull(),
	articleId: text("article_id").notNull(),
	startedAt: timestamp("started_at", { mode: 'string' }).defaultNow().notNull(),
	endedAt: timestamp("ended_at", { mode: 'string' }),
	durationSeconds: integer("duration_seconds"),
	scrollPercentage: real("scroll_percentage").default(0).notNull(),
	deviceType: text("device_type"),
	lastScrollPosition: integer("last_scroll_position").default(0).notNull(),
}, (table) => [
	index("reading_sessions_article_id_idx").using("btree", table.articleId.asc().nullsLast().op("text_ops")),
	index("reading_sessions_started_at_idx").using("btree", table.startedAt.asc().nullsLast().op("timestamp_ops")),
	index("reading_sessions_user_id_idx").using("btree", table.userId.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.userId],
			foreignColumns: [users.id],
			name: "reading_sessions_user_id_users_id_fk"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.articleId],
			foreignColumns: [articles.id],
			name: "reading_sessions_article_id_articles_id_fk"
		}).onDelete("cascade"),
]);

export const userArticleProgress = pgTable("user_article_progress", {
	id: text().primaryKey().notNull(),
	userId: text("user_id").notNull(),
	articleId: text("article_id").notNull(),
	status: readingStatus().default('not_started').notNull(),
	totalReadingSeconds: integer("total_reading_seconds").default(0).notNull(),
	maxScrollPercentage: real("max_scroll_percentage").default(0).notNull(),
	completedAt: timestamp("completed_at", { mode: 'string' }),
	comprehensionLevel: comprehensionLevel("comprehension_level"),
	lastReadAt: timestamp("last_read_at", { mode: 'string' }).defaultNow().notNull(),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("user_article_progress_article_idx").using("btree", table.articleId.asc().nullsLast().op("text_ops")),
	uniqueIndex("user_article_progress_unique_idx").using("btree", table.userId.asc().nullsLast().op("text_ops"), table.articleId.asc().nullsLast().op("text_ops")),
	index("user_article_progress_user_status_idx").using("btree", table.userId.asc().nullsLast().op("text_ops"), table.status.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.userId],
			foreignColumns: [users.id],
			name: "user_article_progress_user_id_users_id_fk"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.articleId],
			foreignColumns: [articles.id],
			name: "user_article_progress_article_id_articles_id_fk"
		}).onDelete("cascade"),
]);

export const userArticleRecommendations = pgTable("user_article_recommendations", {
	id: text().primaryKey().notNull(),
	userId: text("user_id").notNull(),
	articleId: text("article_id").notNull(),
	score: real().notNull(),
	strategy: recommendationStrategy().notNull(),
	reason: text(),
	metadata: jsonb(),
	generatedAt: timestamp("generated_at", { mode: 'string' }).defaultNow().notNull(),
	expiresAt: timestamp("expires_at", { mode: 'string' }),
}, (table) => [
	index("user_article_recommendations_expires_at_idx").using("btree", table.expiresAt.asc().nullsLast().op("timestamp_ops")),
	uniqueIndex("user_article_recommendations_unique_idx").using("btree", table.userId.asc().nullsLast().op("enum_ops"), table.articleId.asc().nullsLast().op("enum_ops"), table.strategy.asc().nullsLast().op("enum_ops")),
	index("user_article_recommendations_user_score_idx").using("btree", table.userId.asc().nullsLast().op("text_ops"), table.score.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.userId],
			foreignColumns: [users.id],
			name: "user_article_recommendations_user_id_users_id_fk"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.articleId],
			foreignColumns: [articles.id],
			name: "user_article_recommendations_article_id_articles_id_fk"
		}).onDelete("cascade"),
]);

export const userBehaviorPatterns = pgTable("user_behavior_patterns", {
	id: text().primaryKey().notNull(),
	userId: text("user_id").notNull(),
	averageReadingSpeedWpm: integer("average_reading_speed_wpm"),
	preferredReadingTimes: jsonb("preferred_reading_times"),
	completionRate: real("completion_rate"),
	averageSessionDurationMinutes: integer("average_session_duration_minutes"),
	totalArticlesRead: integer("total_articles_read").default(0).notNull(),
	totalReadingTimeHours: real("total_reading_time_hours").default(0).notNull(),
	lastCalculatedAt: timestamp("last_calculated_at", { mode: 'string' }).defaultNow().notNull(),
	createdAt: timestamp("created_at", { mode: 'string' }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("user_behavior_patterns_user_id_idx").using("btree", table.userId.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.userId],
			foreignColumns: [users.id],
			name: "user_behavior_patterns_user_id_users_id_fk"
		}).onDelete("cascade"),
	unique("user_behavior_patterns_user_id_unique").on(table.userId),
]);

export const userLevelHistory = pgTable("user_level_history", {
	id: text().primaryKey().notNull(),
	userId: text("user_id").notNull(),
	fromLevel: integer("from_level").notNull(),
	toLevel: integer("to_level").notNull(),
	reason: levelChangeReason().notNull(),
	context: jsonb(),
	changedAt: timestamp("changed_at", { mode: 'string' }).defaultNow().notNull(),
}, (table) => [
	index("user_level_history_changed_at_idx").using("btree", table.changedAt.asc().nullsLast().op("timestamp_ops")),
	index("user_level_history_user_id_idx").using("btree", table.userId.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.userId],
			foreignColumns: [users.id],
			name: "user_level_history_user_id_users_id_fk"
		}).onDelete("cascade"),
]);
