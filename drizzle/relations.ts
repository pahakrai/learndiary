import { relations } from "drizzle-orm/relations";
import { authors, articles, articleTags, tags, users, comprehensionAssessments, elasticsearchSyncLog, readingSessions, userArticleProgress, userArticleRecommendations, userBehaviorPatterns, userLevelHistory } from "./schema";

export const articlesRelations = relations(articles, ({one, many}) => ({
	author: one(authors, {
		fields: [articles.authorId],
		references: [authors.id]
	}),
	articleTags: many(articleTags),
	comprehensionAssessments: many(comprehensionAssessments),
	elasticsearchSyncLogs: many(elasticsearchSyncLog),
	readingSessions: many(readingSessions),
	userArticleProgresses: many(userArticleProgress),
	userArticleRecommendations: many(userArticleRecommendations),
}));

export const authorsRelations = relations(authors, ({many}) => ({
	articles: many(articles),
}));

export const articleTagsRelations = relations(articleTags, ({one}) => ({
	article: one(articles, {
		fields: [articleTags.articleId],
		references: [articles.id]
	}),
	tag: one(tags, {
		fields: [articleTags.tagId],
		references: [tags.id]
	}),
}));

export const tagsRelations = relations(tags, ({many}) => ({
	articleTags: many(articleTags),
}));

export const comprehensionAssessmentsRelations = relations(comprehensionAssessments, ({one}) => ({
	user: one(users, {
		fields: [comprehensionAssessments.userId],
		references: [users.id]
	}),
	article: one(articles, {
		fields: [comprehensionAssessments.articleId],
		references: [articles.id]
	}),
}));

export const usersRelations = relations(users, ({many}) => ({
	comprehensionAssessments: many(comprehensionAssessments),
	readingSessions: many(readingSessions),
	userArticleProgresses: many(userArticleProgress),
	userArticleRecommendations: many(userArticleRecommendations),
	userBehaviorPatterns: many(userBehaviorPatterns),
	userLevelHistories: many(userLevelHistory),
}));

export const elasticsearchSyncLogRelations = relations(elasticsearchSyncLog, ({one}) => ({
	article: one(articles, {
		fields: [elasticsearchSyncLog.articleId],
		references: [articles.id]
	}),
}));

export const readingSessionsRelations = relations(readingSessions, ({one}) => ({
	user: one(users, {
		fields: [readingSessions.userId],
		references: [users.id]
	}),
	article: one(articles, {
		fields: [readingSessions.articleId],
		references: [articles.id]
	}),
}));

export const userArticleProgressRelations = relations(userArticleProgress, ({one}) => ({
	user: one(users, {
		fields: [userArticleProgress.userId],
		references: [users.id]
	}),
	article: one(articles, {
		fields: [userArticleProgress.articleId],
		references: [articles.id]
	}),
}));

export const userArticleRecommendationsRelations = relations(userArticleRecommendations, ({one}) => ({
	user: one(users, {
		fields: [userArticleRecommendations.userId],
		references: [users.id]
	}),
	article: one(articles, {
		fields: [userArticleRecommendations.articleId],
		references: [articles.id]
	}),
}));

export const userBehaviorPatternsRelations = relations(userBehaviorPatterns, ({one}) => ({
	user: one(users, {
		fields: [userBehaviorPatterns.userId],
		references: [users.id]
	}),
}));

export const userLevelHistoryRelations = relations(userLevelHistory, ({one}) => ({
	user: one(users, {
		fields: [userLevelHistory.userId],
		references: [users.id]
	}),
}));