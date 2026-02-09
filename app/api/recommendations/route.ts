import { NextRequest, NextResponse } from "next/server";
import {
  getOrCreateUser,
  getRecommendations,
  generateRecommendations,
} from "@/lib/db-queries";

export async function GET(request: NextRequest) {
  try {
    // Authenticate user
    const user = await getOrCreateUser();

    // Get query parameters
    const { searchParams } = new URL(request.url);
    const limit = parseInt(searchParams.get("limit") || "10");

    // Get recommendations
    const recommendations = await getRecommendations(user.id, limit);

    return NextResponse.json({
      recommendations,
      count: recommendations.length,
    });
  } catch (error) {
    console.error("Error fetching recommendations:", error);

    if (error instanceof Error && error.message === "User not authenticated") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    return NextResponse.json(
      { error: "Failed to fetch recommendations" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    // Authenticate user
    const user = await getOrCreateUser();

    // Generate new recommendations
    const recommendations = await generateRecommendations(user.id);

    return NextResponse.json({
      recommendations,
      count: recommendations.length,
    });
  } catch (error) {
    console.error("Error generating recommendations:", error);

    if (error instanceof Error && error.message === "User not authenticated") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    return NextResponse.json(
      { error: "Failed to generate recommendations" },
      { status: 500 }
    );
  }
}
