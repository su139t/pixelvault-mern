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

type RouteContext = { params: Promise<{ id: string }> };

export async function PATCH(request: NextRequest, { params }: RouteContext) {
  try {
    const user = await getAuthenticatedUser();
    if (!user) return NextResponse.json({ error: "Please sign in to continue." }, { status: 401 });
    const { id } = await params;
    const body = await request.json();
    const update: { tags?: string[]; description?: string; isFavorite?: boolean } = {};
    if (Array.isArray(body.tags)) {
      const normalizedTags = body.tags.map((tag: unknown) => String(tag).trim().slice(0, 30)).filter(Boolean) as string[];
      update.tags = Array.from(new Set<string>(normalizedTags)).slice(0, 20);
    }
    if (typeof body.description === "string") update.description = body.description.trim().slice(0, 1000);
    if (typeof body.isFavorite === "boolean") update.isFavorite = body.isFavorite;
    if (!Object.keys(update).length) return NextResponse.json({ error: "No supported changes were provided." }, { status: 400 });
    await connectToDatabase();
    const image = await Image.findOneAndUpdate({ imageId: id, ownerTelegramId: user.telegramUserId }, { $set: update }, { returnDocument: "after" }).lean<any>();
    if (!image) return NextResponse.json({ error: "Image not found." }, { status: 404 });
    return NextResponse.json({ image: {
      id: image.imageId, tags: image.tags, description: image.description,
      isFavorite: image.isFavorite,
    } });
  } catch (error) {
    return errorResponse(error, 400);
  }
}

export async function POST(_request: NextRequest, { params }: RouteContext) {
  try {
    const user = await getAuthenticatedUser();
    if (!user) return NextResponse.json({ error: "Please sign in to continue." }, { status: 401 });
    const { id } = await params;
    await connectToDatabase();
    const image = await Image.findOneAndUpdate(
      { imageId: id, ownerTelegramId: user.telegramUserId }, { $set: { trashedAt: null } }, { returnDocument: "after" },
    ).lean<any>();
    if (!image) return NextResponse.json({ error: "Image not found." }, { status: 404 });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return errorResponse(error, 400);
  }
}

export async function DELETE(request: NextRequest, { params }: RouteContext) {
  try {
    const user = await getAuthenticatedUser();
    if (!user) return NextResponse.json({ error: "Please sign in to continue." }, { status: 401 });
    const { id } = await params;
    await connectToDatabase();
    const image = await Image.findOne({ imageId: id, ownerTelegramId: user.telegramUserId }).lean<any>();
    if (!image) return NextResponse.json({ error: "Image not found." }, { status: 404 });
    if (request.nextUrl.searchParams.get("permanent") !== "true") {
      await Image.updateOne({ _id: image._id, ownerTelegramId: user.telegramUserId }, { $set: { trashedAt: new Date() } });
      return NextResponse.json({ ok: true, trashedAt: new Date().toISOString() });
    }
    if (!image.trashedAt) return NextResponse.json({ error: "Move this photo to Trash before permanently deleting it." }, { status: 409 });
    await withTelegramClient(user.telegramSession, async (client) => {
      await deleteTelegramMessages(client, [image.originalMessageId, image.thumbnailMessageId]);
    });
    await Image.deleteOne({ _id: image._id, ownerTelegramId: user.telegramUserId });
    await removeImagesFromAlbums(user.id, [image._id]);
    await AIMetadata.deleteOne({ image: image._id, owner: user.id }).catch((error) => {
      console.error("Could not remove AI metadata for deleted image", { imageId: id, error });
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return errorResponse(error, 400);
  }
}
