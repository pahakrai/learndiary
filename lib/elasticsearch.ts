import { Client } from "@elastic/elasticsearch";
import { db } from "@/db";
import { articles, authors, articleTags, tags, elasticsearchSyncLog } from "@/db/schema";
import { eq } from "drizzle-orm";

// Elasticsearch client (lazy initialization)
let esClient: Client | null = null;

/**
 * Initialize Elasticsearch client
 * Returns null if Elasticsearch is not configured (graceful degradation)
 */
export function getElasticsearchClient(): Client | null {
  // Skip if no credentials configured
  if (!process.env.ELASTICSEARCH_NODE || !process.env.ELASTICSEARCH_API_KEY) {
    console.warn("Elasticsearch not configured. Skipping Elasticsearch operations.");
    return null;
  }

  if (!esClient) {
    esClient = new Client({
      node: process.env.ELASTICSEARCH_NODE,
      auth: {
        apiKey: process.env.ELASTICSEARCH_API_KEY,
      },
    });
  }

  return esClient;
}

/**
 * Create article index with mapping
 * Call this once during initial setup
 */
export async function createArticleIndex() {
  const client = getElasticsearchClient();
  if (!client) return;

  const indexName = "articles";

  try {
    // Check if index exists
    const exists = await client.indices.exists({ index: indexName });

    if (exists) {
      console.log(`Index ${indexName} already exists`);
      return;
    }

    // Create index with mapping
    await client.indices.create({
      index: indexName,
      mappings: {
        properties: {
          id: { type: "keyword" },
          title: { type: "text", analyzer: "english" },
          content: { type: "text", analyzer: "english" },
          summary: { type: "text" },
          level: { type: "integer" },
          author_name: { type: "text" },
          author_id: { type: "keyword" },
          tags: { type: "keyword" },
          published_at: { type: "date" },
          estimated_reading_minutes: { type: "integer" },
        },
      },
    });

    console.log(`Index ${indexName} created successfully`);
  } catch (error) {
    console.error("Error creating article index:", error);
    throw error;
  }
}

/**
 * Index a single article to Elasticsearch
 */
export async function indexArticle(articleId: string): Promise<boolean> {
  const client = getElasticsearchClient();
  if (!client) return false;

  try {
    // Fetch article with author and tags
    const articleData = await db
      .select({
        article: articles,
        author: authors,
      })
      .from(articles)
      .innerJoin(authors, eq(articles.authorId, authors.id))
      .where(eq(articles.id, articleId))
      .limit(1);

    if (articleData.length === 0) {
      throw new Error("Article not found");
    }

    const { article, author } = articleData[0];

    // Get article tags
    const articleTagsData = await db
      .select({
        tag: tags,
      })
      .from(articleTags)
      .innerJoin(tags, eq(articleTags.tagId, tags.id))
      .where(eq(articleTags.articleId, articleId));

    const tagNames = articleTagsData.map((t) => t.tag.name);

    // Index to Elasticsearch
    await client.index({
      index: "articles",
      id: article.id,
      document: {
        id: article.id,
        title: article.title,
        content: article.content,
        summary: article.summary,
        level: article.level,
        author_name: author.name,
        author_id: author.id,
        tags: tagNames,
        published_at: article.publishedAt,
        estimated_reading_minutes: article.estimatedReadingMinutes,
      },
    });

    // Log success
    await db.insert(elasticsearchSyncLog).values({
      id: crypto.randomUUID(),
      articleId,
      operation: "index",
      status: "success",
      attemptCount: 1,
      completedAt: new Date(),
    });

    return true;
  } catch (error) {
    console.error("Error indexing article:", error);

    // Log failure
    await db.insert(elasticsearchSyncLog).values({
      id: crypto.randomUUID(),
      articleId,
      operation: "index",
      status: "failed",
      attemptCount: 1,
      errorMessage: error instanceof Error ? error.message : "Unknown error",
    });

    return false;
  }
}

/**
 * Update article in Elasticsearch index
 */
export async function updateArticleIndex(articleId: string): Promise<boolean> {
  // For simplicity, we'll just re-index the article
  // Elasticsearch will overwrite the existing document
  return await indexArticle(articleId);
}

/**
 * Delete article from Elasticsearch index
 */
export async function deleteArticleIndex(articleId: string): Promise<boolean> {
  const client = getElasticsearchClient();
  if (!client) return false;

  try {
    await client.delete({
      index: "articles",
      id: articleId,
    });

    // Log success
    await db.insert(elasticsearchSyncLog).values({
      id: crypto.randomUUID(),
      articleId,
      operation: "delete",
      status: "success",
      attemptCount: 1,
      completedAt: new Date(),
    });

    return true;
  } catch (error) {
    console.error("Error deleting article from index:", error);

    // Log failure
    await db.insert(elasticsearchSyncLog).values({
      id: crypto.randomUUID(),
      articleId,
      operation: "delete",
      status: "failed",
      attemptCount: 1,
      errorMessage: error instanceof Error ? error.message : "Unknown error",
    });

    return false;
  }
}

/**
 * Search articles with personalized level-based scoring
 */
export async function searchArticles(
  query: string,
  userLevel: number,
  limit: number = 10
) {
  const client = getElasticsearchClient();
  if (!client) {
    // Graceful fallback: return empty results
    console.warn("Elasticsearch not available. Returning empty search results.");
    return [];
  }

  try {
    const response = await client.search({
      index: "articles",
      size: limit,
      query: {
        bool: {
          must: [
            {
              multi_match: {
                query,
                fields: ["title^3", "summary^2", "content", "tags^2"],
              },
            },
          ],
          should: [
            {
              function_score: {
                query: { match_all: {} },
                functions: [
                  {
                    gauss: {
                      level: {
                        origin: userLevel,
                        scale: 2,
                        decay: 0.5,
                      },
                    },
                  },
                ],
              },
            },
          ],
        },
      },
    } as any); // Type cast to avoid strict Elasticsearch typing issues

    return response.hits.hits.map((hit: any) => ({
      id: hit._source.id,
      title: hit._source.title,
      summary: hit._source.summary,
      level: hit._source.level,
      author_name: hit._source.author_name,
      author_id: hit._source.author_id,
      tags: hit._source.tags,
      estimated_reading_minutes: hit._source.estimated_reading_minutes,
      score: hit._score,
    }));
  } catch (error) {
    console.error("Error searching articles:", error);
    // Graceful fallback
    return [];
  }
}

/**
 * Batch index all published articles
 * Use for initial setup or full reindex
 */
export async function batchIndexArticles(): Promise<{
  total: number;
  success: number;
  failed: number;
}> {
  const client = getElasticsearchClient();
  if (!client) {
    return { total: 0, success: 0, failed: 0 };
  }

  try {
    // Get all published articles
    const publishedArticles = await db
      .select({ id: articles.id })
      .from(articles)
      .where(eq(articles.isPublished, true));

    let success = 0;
    let failed = 0;

    // Index each article
    for (const article of publishedArticles) {
      const result = await indexArticle(article.id);
      if (result) {
        success++;
      } else {
        failed++;
      }
    }

    return {
      total: publishedArticles.length,
      success,
      failed,
    };
  } catch (error) {
    console.error("Error batch indexing articles:", error);
    throw error;
  }
}

/**
 * Retry failed sync operations
 * Call periodically to handle transient failures
 */
export async function retryFailedSyncs(maxAttempts: number = 3): Promise<void> {
  const client = getElasticsearchClient();
  if (!client) return;

  try {
    // Get failed sync logs with attempt count < maxAttempts
    const failedSyncs = await db
      .select()
      .from(elasticsearchSyncLog)
      .where(eq(elasticsearchSyncLog.status, "failed"))
      .limit(100);

    for (const sync of failedSyncs) {
      if (sync.attemptCount >= maxAttempts) {
        continue; // Skip if max attempts reached
      }

      if (!sync.articleId) {
        continue; // Skip if no article ID
      }

      // Retry the operation
      let success = false;
      if (sync.operation === "index" || sync.operation === "update") {
        success = await indexArticle(sync.articleId);
      } else if (sync.operation === "delete") {
        success = await deleteArticleIndex(sync.articleId);
      }

      // Update sync log
      if (success) {
        await db
          .update(elasticsearchSyncLog)
          .set({
            status: "success",
            attemptCount: sync.attemptCount + 1,
            completedAt: new Date(),
          })
          .where(eq(elasticsearchSyncLog.id, sync.id));
      } else {
        await db
          .update(elasticsearchSyncLog)
          .set({
            attemptCount: sync.attemptCount + 1,
          })
          .where(eq(elasticsearchSyncLog.id, sync.id));
      }
    }
  } catch (error) {
    console.error("Error retrying failed syncs:", error);
  }
}
