import { NextResponse } from "next/server";
import { Types } from "mongoose";
import { getAuthenticatedUser } from "@/lib/auth";
import { connectToDatabase } from "@/lib/db";
import { AIMetadata } from "@/models/AIMetadata";

export async function GET() {
  try {
    const user = await getAuthenticatedUser();
    if (!user) return NextResponse.json({ error: "Please sign in to continue." }, { status: 401 });
    await connectToDatabase();
    const collections = await AIMetadata.aggregate([
      { $match: { owner: new Types.ObjectId(user.id), status: "completed" } },
      { $unwind: "$generatedTags" },
      { $group: { _id: { $toLower: "$generatedTags" }, name: { $first: "$generatedTags" }, count: { $sum: 1 } } },
      { $match: { count: { $gt: 1 } } },
      { $sort: { count: -1, name: 1 } },
      { $limit: 16 },
    ]);
    return NextResponse.json({ collections: collections.map((item) => ({ name: item.name, count: item.count })) });
  } catch (error) {
    console.error("Could not build smart collections", error);
    return NextResponse.json({ error: "Could not load smart collections." }, { status: 500 });
  }
}
