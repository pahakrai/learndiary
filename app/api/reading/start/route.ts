import { NextRequest, NextResponse } from "next/server";
import { getOrCreateUser, startReadingSession } from "@/lib/db-queries";

export async function POST(request: NextRequest) {
  try {
    // Authenticate user
    const user = await getOrCreateUser();

    // Parse request body
    const body = await request.json();
    const { articleId, deviceType } = body;

    if (!articleId) {
      return NextResponse.json(
        { error: "articleId is required" },
        { status: 400 }
      );
    }

    // Start reading session
    const session = await startReadingSession(
      user.id,
      articleId,
      deviceType || "desktop"
    );

    return NextResponse.json({
      sessionId: session.id,
      startedAt: session.startedAt,
    });
  } catch (error) {
    console.error("Error starting reading session:", error);

    if (error instanceof Error && error.message === "User not authenticated") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    return NextResponse.json(
      { error: "Failed to start reading session" },
      { status: 500 }
    );
  }
}
