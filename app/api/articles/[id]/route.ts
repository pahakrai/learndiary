import { NextRequest, NextResponse } from "next/server";
import { getOrCreateUser, getArticleWithProgress } from "@/lib/db-queries";
import { db } from "@/db";
import { articles } from "@/db/schema";
import { eq } from "drizzle-orm";
import { updateArticleIndex, deleteArticleIndex } from "@/lib/elasticsearch";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    // Authenticate user
    const user = await getOrCreateUser();
    const { id } = await params;

    // Get article with user progress
    const article = await getArticleWithProgress(id, user.id);

    return NextResponse.json(article);
  } catch (error) {
    console.error("Error fetching article:", error);

    if (error instanceof Error && error.message === "User not authenticated") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (error instanceof Error && error.message === "Article not found") {
      return NextResponse.json({ error: "Article not found" }, { status: 404 });
    }

    return NextResponse.json(
      { error: "Failed to fetch article" },
      { status: 500 }
    );
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    // Authenticate user (admin check would go here)
    await getOrCreateUser();
    const { id } = await params;

    // Parse request body
    const body = await request.json();
    const {
      title,
      content,
      summary,
      level,
      estimatedReadingMinutes,
      isPublished,
    } = body;

    // Build update object
    const updateData: any = {
      updatedAt: new Date(),
    };

    if (title !== undefined) updateData.title = title;
    if (content !== undefined) updateData.content = content;
    if (summary !== undefined) updateData.summary = summary;
    if (level !== undefined) updateData.level = level;
    if (estimatedReadingMinutes !== undefined)
      updateData.estimatedReadingMinutes = estimatedReadingMinutes;
    if (isPublished !== undefined) {
      updateData.isPublished = isPublished;
      if (isPublished && !updateData.publishedAt) {
        updateData.publishedAt = new Date();
      }
    }

    // Update article
    const updatedArticle = await db
      .update(articles)
      .set(updateData)
      .where(eq(articles.id, id))
      .returning();

    if (updatedArticle.length === 0) {
      return NextResponse.json({ error: "Article not found" }, { status: 404 });
    }

    // Sync to Elasticsearch if published
    if (updatedArticle[0].isPublished) {
      await updateArticleIndex(id);
    }

    return NextResponse.json(updatedArticle[0]);
  } catch (error) {
    console.error("Error updating article:", error);

    if (error instanceof Error && error.message === "User not authenticated") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    return NextResponse.json(
      { error: "Failed to update article" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    // Authenticate user (admin check would go here)
    await getOrCreateUser();
    const { id } = await params;

    // Delete article
    const deletedArticle = await db
      .delete(articles)
      .where(eq(articles.id, id))
      .returning();

    if (deletedArticle.length === 0) {
      return NextResponse.json({ error: "Article not found" }, { status: 404 });
    }

    // Remove from Elasticsearch index
    await deleteArticleIndex(id);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error deleting article:", error);

    if (error instanceof Error && error.message === "User not authenticated") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    return NextResponse.json(
      { error: "Failed to delete article" },
      { status: 500 }
    );
  }
}
