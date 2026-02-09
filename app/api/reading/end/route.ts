import { NextRequest, NextResponse } from "next/server";
import { getOrCreateUser, endReadingSession } from "@/lib/db-queries";

export async function POST(request: NextRequest) {
  try {
    // Authenticate user
    await getOrCreateUser();

    // Parse request body
    const body = await request.json();
    const { sessionId, scrollPercentage, durationSeconds } = body;

    if (
      !sessionId ||
      scrollPercentage === undefined ||
      durationSeconds === undefined
    ) {
      return NextResponse.json(
        {
          error: "sessionId, scrollPercentage, and durationSeconds are required",
        },
        { status: 400 }
      );
    }

    // Validate inputs
    if (scrollPercentage < 0 || scrollPercentage > 100) {
      return NextResponse.json(
        { error: "scrollPercentage must be between 0 and 100" },
        { status: 400 }
      );
    }

    if (durationSeconds < 0) {
      return NextResponse.json(
        { error: "durationSeconds must be positive" },
        { status: 400 }
      );
    }

    // End reading session
    const session = await endReadingSession(
      sessionId,
      scrollPercentage,
      durationSeconds
    );

    return NextResponse.json({
      sessionId: session.id,
      endedAt: session.endedAt,
      completed: scrollPercentage >= 90,
    });
  } catch (error) {
    console.error("Error ending reading session:", error);

    if (error instanceof Error && error.message === "User not authenticated") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (error instanceof Error && error.message === "Session not found") {
      return NextResponse.json({ error: "Session not found" }, { status: 404 });
    }

    return NextResponse.json(
      { error: "Failed to end reading session" },
      { status: 500 }
    );
  }
}
