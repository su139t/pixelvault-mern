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

export async function POST(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser();
    if (!user) return NextResponse.json({ error: "Please sign in to continue." }, { status: 401 });
    const body = await request.json();
    const ids = Array.isArray(body.ids)
      ? [...new Set(body.ids.filter((id: unknown): id is string => typeof id === "string" && id.length > 0))].slice(0, 100)
      : [];
    const fields = ["isFavorite"] as const;
    const field = fields.find((candidate) => candidate === body.field);
    if (!ids.length) return NextResponse.json({ error: "Select at least one image." }, { status: 400 });
    if (body.action === "trash" || body.action === "restore") {
      await connectToDatabase();
      const result = await Image.updateMany(
        { imageId: { $in: ids }, ownerTelegramId: user.telegramUserId },
        { $set: { trashedAt: body.action === "trash" ? new Date() : null } },
      );
      return NextResponse.json({ updatedCount: result.modifiedCount });
    }
    if (body.action === "permanent-delete") {
      await connectToDatabase();
      const images = await Image.find({ imageId: { $in: ids }, ownerTelegramId: user.telegramUserId, trashedAt: { $ne: null } }).lean<any[]>();
      if (!images.length) return NextResponse.json({ deletedIds: [], deletedCount: 0 });
      await withTelegramClient(user.telegramSession, (client) => deleteTelegramMessages(client, images.flatMap((image) => [image.originalMessageId, image.thumbnailMessageId])));
      await Image.deleteMany({ _id: { $in: images.map((image) => image._id) }, ownerTelegramId: user.telegramUserId });
      await Promise.all([
        AIMetadata.deleteMany({ image: { $in: images.map((image) => image._id) }, owner: user.id }),
        removeImagesFromAlbums(user.id, images.map((image) => image._id)),
      ]);
      return NextResponse.json({ deletedIds: images.map((image) => image.imageId), deletedCount: images.length });
    }
    if (!field || typeof body.value !== "boolean") {
      return NextResponse.json({ error: "Choose images and a valid organization action." }, { status: 400 });
    }
    await connectToDatabase();
    const result = await Image.updateMany(
      { imageId: { $in: ids }, ownerTelegramId: user.telegramUserId },
      { $set: { [field]: body.value } },
    );
    return NextResponse.json({ updatedCount: result.modifiedCount });
  } catch (error) {
    return errorResponse(error, 400);
  }
}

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
    const permanent = request.nextUrl.searchParams.get("permanent") === "true";
    const images = await Image.find({
      imageId: { $in: ids },
      ownerTelegramId: user.telegramUserId,
      ...(permanent ? { trashedAt: { $ne: null } } : {}),
    }).lean<any[]>();

    if (!images.length) return NextResponse.json({ deletedIds: [], deletedCount: 0 });

    if (!permanent) {
      const trashedAt = new Date();
      await Image.updateMany({
        _id: { $in: images.map((image) => image._id) },
        ownerTelegramId: user.telegramUserId,
      }, { $set: { trashedAt } });
      return NextResponse.json({ deletedIds: images.map((image) => image.imageId), deletedCount: images.length, trashed: true });
    }
    const messageIds = images.flatMap((image) => [image.originalMessageId, image.thumbnailMessageId]);
    await withTelegramClient(user.telegramSession, (client) => deleteTelegramMessages(client, messageIds));
    const deleted = await Image.deleteMany({
      _id: { $in: images.map((image) => image._id) },
      ownerTelegramId: user.telegramUserId,
    });
    await AIMetadata.deleteMany({
      image: { $in: images.map((image) => image._id) },
      owner: user.id,
    }).catch((error) => {
      console.error("Could not remove AI metadata for bulk-deleted images", { imageIds: ids, error });
    });
    await removeImagesFromAlbums(user.id, images.map((image) => image._id));

    return NextResponse.json({ deletedIds: images.map((image) => image.imageId), deletedCount: deleted.deletedCount });
  } catch (error) {
    return errorResponse(error, 400);
  }
}
