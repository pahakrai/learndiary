import { NextRequest, NextResponse } from "next/server";
import { getOrCreateUser } from "@/lib/db-queries";
import { searchArticles } from "@/lib/elasticsearch";
import { db } from "@/db";
import { articles, authors } from "@/db/schema";
import { and, eq, ilike, or } from "drizzle-orm";

export async function GET(request: NextRequest) {
  try {
    // Authenticate user
    const user = await getOrCreateUser();

    // Get query parameters
    const { searchParams } = new URL(request.url);
    const query = searchParams.get("q");
    const limit = parseInt(searchParams.get("limit") || "10");

    if (!query) {
      return NextResponse.json(
        { error: "Query parameter 'q' is required" },
        { status: 400 }
      );
    }

    // Try Elasticsearch search first
    const esResults = await searchArticles(query, user.currentLevel, limit);

    // If Elasticsearch returned results, use them
    if (esResults.length > 0) {
      return NextResponse.json({
        results: esResults,
        source: "elasticsearch",
        count: esResults.length,
      });
    }

    // Fallback to PostgreSQL full-text search if Elasticsearch unavailable
    console.log("Falling back to PostgreSQL search");

    const pgResults = await db
      .select({
        id: articles.id,
        title: articles.title,
        summary: articles.summary,
        level: articles.level,
        estimated_reading_minutes: articles.estimatedReadingMinutes,
        author_name: authors.name,
        author_id: authors.id,
      })
      .from(articles)
      .innerJoin(authors, eq(articles.authorId, authors.id))
      .where(
        and(
          eq(articles.isPublished, true),
          or(
            ilike(articles.title, `%${query}%`),
            ilike(articles.content, `%${query}%`),
            ilike(articles.summary, `%${query}%`)
          )
        )
      )
      .limit(limit);

    return NextResponse.json({
      results: pgResults,
      source: "postgresql",
      count: pgResults.length,
    });
  } catch (error) {
    console.error("Error searching articles:", error);

    if (error instanceof Error && error.message === "User not authenticated") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    return NextResponse.json(
      { error: "Failed to search articles" },
      { status: 500 }
    );
  }
}
