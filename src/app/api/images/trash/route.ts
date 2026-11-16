import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth";
import { connectToDatabase } from "@/lib/db";
import { errorResponse } from "@/lib/errors";
import { removeImagesFromAlbums } from "@/lib/albums";
import { deleteTelegramMessages, withTelegramClient } from "@/lib/telegram";
import { AIMetadata } from "@/models/AIMetadata";
import { Image } from "@/models/image";

export const runtime = "nodejs";
export const maxDuration = 300;

export async function DELETE(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser();
    if (!user) return NextResponse.json({ error: "Please sign in to continue." }, { status: 401 });
    const onlyExpired = request.nextUrl.searchParams.get("expired") === "true";
    const configuredDays = Number(process.env.TRASH_RETENTION_DAYS ?? 30);
    const retentionDays = Number.isFinite(configuredDays) && configuredDays > 0 ? configuredDays : 30;
    const filter: Record<string, unknown> = { ownerTelegramId: user.telegramUserId, trashedAt: { $ne: null } };
    if (onlyExpired) filter.trashedAt = { $lte: new Date(Date.now() - retentionDays * 24 * 60 * 60 * 1000) };
    await connectToDatabase();
    const images = await Image.find(filter).lean<any[]>();
    if (!images.length) return NextResponse.json({ deletedCount: 0 });
    await withTelegramClient(user.telegramSession, async (client) => {
      const messageIds = images.flatMap((image) => [image.originalMessageId, image.thumbnailMessageId]);
      for (let offset = 0; offset < messageIds.length; offset += 100) {
        await deleteTelegramMessages(client, messageIds.slice(offset, offset + 100));
      }
    });
    await Image.deleteMany({ _id: { $in: images.map((image) => image._id) }, ownerTelegramId: user.telegramUserId });
    await Promise.all([
      AIMetadata.deleteMany({ image: { $in: images.map((image) => image._id) }, owner: user.id }),
      removeImagesFromAlbums(user.id, images.map((image) => image._id)),
    ]);
    return NextResponse.json({ deletedCount: images.length, retentionDays });
  } catch (error) {
    return errorResponse(error, 400);
  }
}
