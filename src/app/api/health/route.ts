import { NextResponse } from "next/server";
import { connectToDatabase } from "@/lib/db";

export const runtime = "nodejs";

export async function GET() {
  const checkedAt = new Date().toISOString();

  try {
    const mongoose = await connectToDatabase();
    const database = mongoose.connection.db;
    if (!database) throw new Error("Database connection is unavailable.");

    await database.admin().ping();

    return NextResponse.json(
      { status: "ok", database: "connected", checkedAt },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return NextResponse.json(
      { status: "error", database: "unavailable", checkedAt },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}
