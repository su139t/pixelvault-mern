import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth";
import { connectToDatabase } from "@/lib/db";
import { errorResponse } from "@/lib/errors";
import { deleteTelegramMessages, withTelegramClient } from "@/lib/telegram";
import { Image } from "@/models/image";

export const runtime = "nodejs";
export const maxDuration = 300;

export async function DELETE(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser();
    if (!user) return NextResponse.json({ error: "Please sign in to continue." }, { status: 401 });

    const body = await request.json();
    const ids = Array.isArray(body.ids)
      ? [...new Set(body.ids.filter((id: unknown): id is string => typeof id === "string" && id.length > 0))].slice(0, 100)
      : [];
    if (!ids.length) return NextResponse.json({ error: "Select at least one image to delete." }, { status: 400 });

    await connectToDatabase();
    const images = await Image.find({
      imageId: { $in: ids },
      ownerTelegramId: user.telegramUserId,
    }).lean<any[]>();

    if (!images.length) return NextResponse.json({ deletedIds: [], deletedCount: 0 });

    const messageIds = images.flatMap((image) => [image.originalMessageId, image.thumbnailMessageId]);
    await withTelegramClient(user.telegramSession, (client) => deleteTelegramMessages(client, messageIds));
    const deleted = await Image.deleteMany({
      _id: { $in: images.map((image) => image._id) },
      ownerTelegramId: user.telegramUserId,
    });

    return NextResponse.json({ deletedIds: images.map((image) => image.imageId), deletedCount: deleted.deletedCount });
  } catch (error) {
    return errorResponse(error, 400);
  }
}
