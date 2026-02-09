import { db } from "@/db";
import {
  users,
  articles,
  readingSessions,
  userArticleProgress,
  userLevelHistory,
  userArticleRecommendations,
  authors,
  articleTags,
  tags,
  comprehensionAssessments,
} from "@/db/schema";
import { currentUser } from "@clerk/nextjs/server";
import { eq, and, gte, lte, desc, sql, inArray } from "drizzle-orm";

/**
 * Get or create user in database (Just-in-Time sync with Clerk)
 * Call this in all authenticated API routes and server components
 */
export async function getOrCreateUser() {
  const clerkUser = await currentUser();

  if (!clerkUser) {
    throw new Error("User not authenticated");
  }

  // Check if user exists in database
  const existingUser = await db
    .select()
    .from(users)
    .where(eq(users.clerkId, clerkUser.id))
    .limit(1);

  if (existingUser.length > 0) {
    return existingUser[0];
  }

  // Create new user with level 0
  const newUser = await db
    .insert(users)
    .values({
      id: crypto.randomUUID(),
      clerkId: clerkUser.id,
      email: clerkUser.emailAddresses[0]?.emailAddress || "",
      firstName: clerkUser.firstName,
      lastName: clerkUser.lastName,
      imageUrl: clerkUser.imageUrl,
      currentLevel: 0,
    })
    .returning();

  return newUser[0];
}

/**
 * Get personalized articles for user based on their level
 * Returns unread articles within user's level range (±2)
 */
export async function getPersonalizedArticles(
  userId: string,
  limit: number = 10
) {
  const user = await db.select().from(users).where(eq(users.id, userId));

  if (user.length === 0) {
    throw new Error("User not found");
  }

  const userLevel = user[0].currentLevel;
  const minLevel = Math.max(0, userLevel - 2);
  const maxLevel = userLevel + 2;

  // Get articles within level range that user hasn't read yet
  const personalizedArticles = await db
    .select({
      id: articles.id,
      title: articles.title,
      summary: articles.summary,
      level: articles.level,
      estimatedReadingMinutes: articles.estimatedReadingMinutes,
      publishedAt: articles.publishedAt,
      author: {
        id: authors.id,
        name: authors.name,
        imageUrl: authors.imageUrl,
      },
    })
    .from(articles)
    .innerJoin(authors, eq(articles.authorId, authors.id))
    .leftJoin(
      userArticleProgress,
      and(
        eq(userArticleProgress.articleId, articles.id),
        eq(userArticleProgress.userId, userId)
      )
    )
    .where(
      and(
        eq(articles.isPublished, true),
        gte(articles.level, minLevel),
        lte(articles.level, maxLevel),
        sql`${userArticleProgress.id} IS NULL` // Not started yet
      )
    )
    .orderBy(desc(articles.publishedAt))
    .limit(limit);

  return personalizedArticles;
}

/**
 * Start a new reading session
 */
export async function startReadingSession(
  userId: string,
  articleId: string,
  deviceType: string = "desktop"
) {
  const sessionId = crypto.randomUUID();

  // Create reading session
  const session = await db
    .insert(readingSessions)
    .values({
      id: sessionId,
      userId,
      articleId,
      deviceType,
      startedAt: new Date(),
    })
    .returning();

  // Create or update user article progress
  const existingProgress = await db
    .select()
    .from(userArticleProgress)
    .where(
      and(
        eq(userArticleProgress.userId, userId),
        eq(userArticleProgress.articleId, articleId)
      )
    );

  if (existingProgress.length === 0) {
    // Create new progress record
    await db.insert(userArticleProgress).values({
      id: crypto.randomUUID(),
      userId,
      articleId,
      status: "in_progress",
      lastReadAt: new Date(),
    });
  } else {
    // Update existing progress
    await db
      .update(userArticleProgress)
      .set({
        status: "in_progress",
        lastReadAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(userArticleProgress.id, existingProgress[0].id));
  }

  return session[0];
}

/**
 * Update reading session progress (called periodically from frontend)
 */
export async function updateReadingProgress(
  sessionId: string,
  scrollPercentage: number
) {
  await db
    .update(readingSessions)
    .set({
      scrollPercentage,
      lastScrollPosition: Math.floor(scrollPercentage * 100), // Approximate pixel position
    })
    .where(eq(readingSessions.id, sessionId));
}

/**
 * End reading session and update aggregated progress
 */
export async function endReadingSession(
  sessionId: string,
  scrollPercentage: number,
  durationSeconds: number
) {
  // Update session
  const session = await db
    .update(readingSessions)
    .set({
      endedAt: new Date(),
      scrollPercentage,
      durationSeconds,
    })
    .where(eq(readingSessions.id, sessionId))
    .returning();

  if (session.length === 0) {
    throw new Error("Session not found");
  }

  const { userId, articleId } = session[0];

  // Update aggregated progress
  const progress = await db
    .select()
    .from(userArticleProgress)
    .where(
      and(
        eq(userArticleProgress.userId, userId),
        eq(userArticleProgress.articleId, articleId)
      )
    );

  if (progress.length > 0) {
    const currentProgress = progress[0];
    const newTotalSeconds =
      currentProgress.totalReadingSeconds + durationSeconds;
    const newMaxScroll = Math.max(
      currentProgress.maxScrollPercentage,
      scrollPercentage
    );

    // Mark as completed if scrolled >90%
    const isCompleted = scrollPercentage >= 90;

    await db
      .update(userArticleProgress)
      .set({
        totalReadingSeconds: newTotalSeconds,
        maxScrollPercentage: newMaxScroll,
        status: isCompleted ? "completed" : "in_progress",
        completedAt: isCompleted ? new Date() : currentProgress.completedAt,
        lastReadAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(userArticleProgress.id, currentProgress.id));

    // Check for level progression if article completed
    if (isCompleted) {
      await checkAndUpdateUserLevel(userId);
    }
  }

  return session[0];
}

/**
 * Check if user should level up based on recent reading activity
 * Called after article completion and in daily batch jobs
 */
export async function checkAndUpdateUserLevel(userId: string) {
  const user = await db.select().from(users).where(eq(users.id, userId));

  if (user.length === 0) {
    return;
  }

  const currentLevel = user[0].currentLevel;

  // Get completed articles from last 30 days at current level
  const thirtyDaysAgo = new Date();
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

  const completedArticles = await db
    .select({
      articleId: userArticleProgress.articleId,
      completedAt: userArticleProgress.completedAt,
      comprehensionLevel: userArticleProgress.comprehensionLevel,
      level: articles.level,
    })
    .from(userArticleProgress)
    .innerJoin(
      articles,
      eq(userArticleProgress.articleId, articles.id)
    )
    .where(
      and(
        eq(userArticleProgress.userId, userId),
        eq(userArticleProgress.status, "completed"),
        eq(articles.level, currentLevel),
        gte(userArticleProgress.completedAt!, thirtyDaysAgo)
      )
    );

  // Check if user completed 5+ articles with avg comprehension > 70%
  if (completedArticles.length >= 5) {
    // Calculate average comprehension (simplified - using enum mapping)
    const comprehensionScores = completedArticles
      .filter((a) => a.comprehensionLevel)
      .map((a) => {
        switch (a.comprehensionLevel) {
          case "poor":
            return 25;
          case "fair":
            return 50;
          case "good":
            return 75;
          case "excellent":
            return 100;
          default:
            return 0;
        }
      });

    const avgComprehension: number =
      comprehensionScores.length > 0
        ? comprehensionScores.reduce((a: number, b: number) => a + b, 0) /
          comprehensionScores.length
        : 0;

    // Level up if criteria met
    if (avgComprehension >= 70) {
      const newLevel = currentLevel + 1;

      // Update user level
      await db
        .update(users)
        .set({
          currentLevel: newLevel,
          updatedAt: new Date(),
        })
        .where(eq(users.id, userId));

      // Record level change in history
      await db.insert(userLevelHistory).values({
        id: crypto.randomUUID(),
        userId,
        fromLevel: currentLevel,
        toLevel: newLevel,
        reason: "reading_completion",
        context: {
          articlesCompleted: completedArticles.length,
          averageComprehension: avgComprehension,
          dateRange: {
            from: thirtyDaysAgo.toISOString(),
            to: new Date().toISOString(),
          },
        },
      });

      return { leveledUp: true, newLevel };
    }
  }

  return { leveledUp: false, currentLevel };
}

/**
 * Get user dashboard data (stats and recent activity)
 */
export async function getUserDashboard(userId: string) {
  const user = await db.select().from(users).where(eq(users.id, userId));

  if (user.length === 0) {
    throw new Error("User not found");
  }

  // Get total articles completed
  const completedCount = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(userArticleProgress)
    .where(
      and(
        eq(userArticleProgress.userId, userId),
        eq(userArticleProgress.status, "completed")
      )
    );

  // Get in-progress articles
  const inProgressCount = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(userArticleProgress)
    .where(
      and(
        eq(userArticleProgress.userId, userId),
        eq(userArticleProgress.status, "in_progress")
      )
    );

  // Get recent level changes
  const recentLevelChanges = await db
    .select()
    .from(userLevelHistory)
    .where(eq(userLevelHistory.userId, userId))
    .orderBy(desc(userLevelHistory.changedAt))
    .limit(5);

  // Get recently read articles
  const recentlyRead = await db
    .select({
      articleId: userArticleProgress.articleId,
      title: articles.title,
      status: userArticleProgress.status,
      lastReadAt: userArticleProgress.lastReadAt,
      maxScrollPercentage: userArticleProgress.maxScrollPercentage,
    })
    .from(userArticleProgress)
    .innerJoin(
      articles,
      eq(userArticleProgress.articleId, articles.id)
    )
    .where(eq(userArticleProgress.userId, userId))
    .orderBy(desc(userArticleProgress.lastReadAt))
    .limit(10);

  return {
    user: user[0],
    stats: {
      completedArticles: completedCount[0]?.count || 0,
      inProgressArticles: inProgressCount[0]?.count || 0,
      currentLevel: user[0].currentLevel,
    },
    recentLevelChanges,
    recentlyRead,
  };
}

/**
 * Get article with user progress
 */
export async function getArticleWithProgress(
  articleId: string,
  userId: string
) {
  const article = await db
    .select({
      article: articles,
      author: authors,
      progress: userArticleProgress,
    })
    .from(articles)
    .innerJoin(authors, eq(articles.authorId, authors.id))
    .leftJoin(
      userArticleProgress,
      and(
        eq(userArticleProgress.articleId, articleId),
        eq(userArticleProgress.userId, userId)
      )
    )
    .where(eq(articles.id, articleId))
    .limit(1);

  if (article.length === 0) {
    throw new Error("Article not found");
  }

  // Get article tags
  const articleTagsData = await db
    .select({
      tag: tags,
    })
    .from(articleTags)
    .innerJoin(tags, eq(articleTags.tagId, tags.id))
    .where(eq(articleTags.articleId, articleId));

  return {
    ...article[0],
    tags: articleTagsData.map((t) => t.tag),
  };
}

/**
 * Generate personalized recommendations for user
 * This is a basic level-based recommendation strategy
 * More advanced strategies can be added later
 */
export async function generateRecommendations(
  userId: string,
  limit: number = 20
) {
  const user = await db.select().from(users).where(eq(users.id, userId));

  if (user.length === 0) {
    throw new Error("User not found");
  }

  const userLevel = user[0].currentLevel;

  // Get unread articles near user's level
  const recommendations = await db
    .select({
      id: articles.id,
      title: articles.title,
      level: articles.level,
    })
    .from(articles)
    .leftJoin(
      userArticleProgress,
      and(
        eq(userArticleProgress.articleId, articles.id),
        eq(userArticleProgress.userId, userId)
      )
    )
    .where(
      and(
        eq(articles.isPublished, true),
        gte(articles.level, userLevel - 2),
        lte(articles.level, userLevel + 2),
        sql`${userArticleProgress.id} IS NULL`
      )
    )
    .limit(limit);

  // Clear old recommendations for this user
  await db
    .delete(userArticleRecommendations)
    .where(
      and(
        eq(userArticleRecommendations.userId, userId),
        eq(userArticleRecommendations.strategy, "level_based")
      )
    );

  // Insert new recommendations
  const recommendationRecords = recommendations.map((article) => {
    const levelDiff = Math.abs(article.level - userLevel);
    const score = 1 - levelDiff / 5; // Score based on level proximity

    return {
      id: crypto.randomUUID(),
      userId,
      articleId: article.id,
      score,
      strategy: "level_based" as const,
      reason: `Article at level ${article.level} (your level: ${userLevel})`,
      metadata: { levelDifference: levelDiff },
      generatedAt: new Date(),
    };
  });

  if (recommendationRecords.length > 0) {
    await db.insert(userArticleRecommendations).values(recommendationRecords);
  }

  return recommendationRecords;
}

/**
 * Get recommendations for user
 */
export async function getRecommendations(userId: string, limit: number = 10) {
  const recommendations = await db
    .select({
      id: userArticleRecommendations.id,
      score: userArticleRecommendations.score,
      strategy: userArticleRecommendations.strategy,
      reason: userArticleRecommendations.reason,
      article: {
        id: articles.id,
        title: articles.title,
        summary: articles.summary,
        level: articles.level,
        estimatedReadingMinutes: articles.estimatedReadingMinutes,
      },
      author: {
        id: authors.id,
        name: authors.name,
      },
    })
    .from(userArticleRecommendations)
    .innerJoin(
      articles,
      eq(userArticleRecommendations.articleId, articles.id)
    )
    .innerJoin(authors, eq(articles.authorId, authors.id))
    .where(eq(userArticleRecommendations.userId, userId))
    .orderBy(desc(userArticleRecommendations.score))
    .limit(limit);

  return recommendations;
}
