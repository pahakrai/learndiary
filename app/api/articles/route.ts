import { NextRequest, NextResponse } from "next/server";
import { getOrCreateUser, getPersonalizedArticles } from "@/lib/db-queries";
import { db } from "@/db";
import { articles, authors } from "@/db/schema";
import { indexArticle } from "@/lib/elasticsearch";

export async function GET(request: NextRequest) {
  try {
    // Authenticate user
    const user = await getOrCreateUser();

    // Get query parameters
    const { searchParams } = new URL(request.url);
    const limit = parseInt(searchParams.get("limit") || "10");

    // Get personalized articles
    const personalizedArticles = await getPersonalizedArticles(user.id, limit);

    return NextResponse.json({
      articles: personalizedArticles,
      userLevel: user.currentLevel,
    });
  } catch (error) {
    console.error("Error fetching articles:", error);

    if (error instanceof Error && error.message === "User not authenticated") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    return NextResponse.json(
      { error: "Failed to fetch articles" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    // Authenticate user (admin check would go here)
    await getOrCreateUser();

    // Parse request body
    const body = await request.json();
    const {
      authorId,
      title,
      content,
      summary,
      level,
      estimatedReadingMinutes,
      isPublished,
    } = body;

    // Validate required fields
    if (
      !authorId ||
      !title ||
      !content ||
      !summary ||
      level === undefined ||
      !estimatedReadingMinutes
    ) {
      return NextResponse.json(
        {
          error:
            "authorId, title, content, summary, level, and estimatedReadingMinutes are required",
        },
        { status: 400 }
      );
    }

    // Create article
    const newArticle = await db
      .insert(articles)
      .values({
        id: crypto.randomUUID(),
        authorId,
        title,
        content,
        summary,
        level,
        estimatedReadingMinutes,
        isPublished: isPublished || false,
        publishedAt: isPublished ? new Date() : null,
      })
      .returning();

    // Sync to Elasticsearch if published
    if (isPublished) {
      await indexArticle(newArticle[0].id);
    }

    return NextResponse.json(newArticle[0], { status: 201 });
  } catch (error) {
    console.error("Error creating article:", error);

    if (error instanceof Error && error.message === "User not authenticated") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    return NextResponse.json(
      { error: "Failed to create article" },
      { status: 500 }
    );
  }
}
