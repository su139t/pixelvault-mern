import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth";
import { connectToDatabase } from "@/lib/db";
import { errorResponse } from "@/lib/errors";
import { prepareImage } from "@/lib/image-processing";
import { Image, removeLegacyUniqueIdIndex } from "@/models/image";
import { deleteTelegramMessages, uploadTelegramDocument, withTelegramClient } from "@/lib/telegram";

export const runtime = "nodejs";
export const maxDuration = 300;

function escapeRegex(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser();
    if (!user) return NextResponse.json({ error: "Please sign in to continue." }, { status: 401 });
    const search = request.nextUrl.searchParams.get("q")?.trim().slice(0, 100);
    await connectToDatabase();
    await removeLegacyUniqueIdIndex();
    const filter: Record<string, unknown> = { ownerTelegramId: user.telegramUserId };
    if (search) {
      const regex = new RegExp(escapeRegex(search), "i");
      filter.$or = [{ filename: regex }, { tags: regex }, { description: regex }, { imageId: regex }];
    }
    const images = await Image.find(filter).sort({ createdAt: -1 }).limit(100).lean();
    return NextResponse.json({ images: images.map((image) => ({
      id: image.imageId,
      filename: image.filename,
      mimeType: image.mimeType,
      size: image.size,
      width: image.width,
      height: image.height,
      tags: image.tags,
      description: image.description,
      createdAt: image.createdAt,
    })) });
  } catch (error) {
    return errorResponse(error, 500);
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser();
    if (!user) return NextResponse.json({ error: "Please sign in to continue." }, { status: 401 });
    const form = await request.formData();
    const files = form.getAll("files").filter((item): item is File => item instanceof File);
    if (!files.length) return NextResponse.json({ error: "Choose at least one image to upload." }, { status: 400 });
    if (files.length > 10) return NextResponse.json({ error: "Upload up to 10 images at a time." }, { status: 400 });
    await connectToDatabase();
    await removeLegacyUniqueIdIndex();
    const saved: Array<{ id: string; filename: string }> = [];

    await withTelegramClient(user.telegramSession, async (client) => {
      for (const file of files) {
        const prepared = await prepareImage(file);
        const imageId = randomUUID();
        const originalCaption = `PIXELVAULT_${imageId}`;
        const thumbnailCaption = `PIXELVAULT_THUMB_${imageId}`;
        let originalMessageId: number | undefined;
        let thumbnailMessageId: number | undefined;
        try {
          originalMessageId = await uploadTelegramDocument(client, prepared.original, prepared.filename, originalCaption);
          thumbnailMessageId = await uploadTelegramDocument(client, prepared.thumbnail, `${imageId}.webp`, thumbnailCaption);
          await Image.create({
            imageId,
            ownerTelegramId: user.telegramUserId,
            filename: prepared.filename,
            mimeType: prepared.mimeType,
            size: prepared.size,
            width: prepared.width,
            height: prepared.height,
            originalMessageId,
            thumbnailMessageId,
            tags: [],
            description: "",
          });
          saved.push({ id: imageId, filename: prepared.filename });
        } catch (error) {
          const uploadedIds = [originalMessageId, thumbnailMessageId].filter((id): id is number => typeof id === "number");
          if (uploadedIds.length) await deleteTelegramMessages(client, uploadedIds).catch(() => undefined);
          throw error;
        }
      }
    });
    return NextResponse.json({ uploaded: saved }, { status: 201 });
  } catch (error) {
    return errorResponse(error, 400);
  }
}
