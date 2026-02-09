import { NextRequest, NextResponse } from "next/server";
import { getOrCreateUser, updateReadingProgress } from "@/lib/db-queries";

export async function POST(request: NextRequest) {
  try {
    // Authenticate user
    await getOrCreateUser();

    // Parse request body
    const body = await request.json();
    const { sessionId, scrollPercentage } = body;

    if (!sessionId || scrollPercentage === undefined) {
      return NextResponse.json(
        { error: "sessionId and scrollPercentage are required" },
        { status: 400 }
      );
    }

    // Validate scroll percentage
    if (scrollPercentage < 0 || scrollPercentage > 100) {
      return NextResponse.json(
        { error: "scrollPercentage must be between 0 and 100" },
        { status: 400 }
      );
    }

    // Update reading progress
    await updateReadingProgress(sessionId, scrollPercentage);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error updating reading progress:", error);

    if (error instanceof Error && error.message === "User not authenticated") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    return NextResponse.json(
      { error: "Failed to update reading progress" },
      { status: 500 }
    );
  }
}
