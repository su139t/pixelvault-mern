import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth";
import { connectToDatabase } from "@/lib/db";
import { Album } from "@/models/album";
import { Image } from "@/models/image";
import { AIMetadata } from "@/models/AIMetadata";
import type { ImageAIMetadata, ProcessingStatus } from "@/types/mirage";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(request: NextRequest, { params }: RouteContext) {
  try {
    const user = await getAuthenticatedUser();
    if (!user) return NextResponse.json({ error: "Please sign in to continue." }, { status: 401 });
    const { id } = await params;
    await connectToDatabase();
    const album = await Album.findOne({ _id: id, owner: user.id }).lean<any>();
    if (!album) return NextResponse.json({ error: "Album not found." }, { status: 404 });
    const query = request.nextUrl.searchParams.get("q")?.trim().slice(0, 100);
    const imageFilter: Record<string, unknown> = { _id: { $in: album.imageIds }, ownerTelegramId: user.telegramUserId, trashedAt: null };
    if (query) {
      const regex = new RegExp(query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
      const matchingMetadata = await AIMetadata.find({ owner: user.id, searchableText: regex }).select("image").lean<any[]>();
      imageFilter.$or = [{ filename: regex }, { description: regex }, { tags: regex }, { _id: { $in: matchingMetadata.map((record) => record.image) } }];
    }
    const images = await Image.find(imageFilter)
      .sort({ createdAt: -1 }).lean<any[]>();
    const metadataRecords = images.length
      ? await AIMetadata.find({ owner: user.id, image: { $in: images.map((image) => image._id) } }).lean<any[]>()
      : [];
    const metadataByImage = new Map(metadataRecords.map((record) => [String(record.image), record]));
    return NextResponse.json({ album: {
      id: String(album._id), name: album.name, description: album.description,
      coverImageId: album.coverImage ? String(album.coverImage) : null,
      imageCount: images.length, updatedAt: album.updatedAt,
      images: images.map((image) => ({
        id: image.imageId, filename: image.filename, mimeType: image.mimeType, size: image.size,
        width: image.width, height: image.height, tags: image.tags, description: image.description,
        createdAt: image.createdAt, isFavorite: image.isFavorite, trashedAt: image.trashedAt,
        albumNames: [album.name],
        ai: metadataByImage.has(String(image._id)) ? (() => {
          const metadata = metadataByImage.get(String(image._id));
          return {
            status: metadata.status as ProcessingStatus, modelId: metadata.modelId,
            processedAt: metadata.processedAt?.toISOString(), error: metadata.error || undefined,
            generatedTags: metadata.generatedTags ?? [], result: metadata.result ?? undefined,
          } satisfies ImageAIMetadata;
        })() : undefined,
      })),
    } });
  } catch (error) {
    console.error("Could not load album", error);
    return NextResponse.json({ error: "Could not load album." }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest, { params }: RouteContext) {
  try {
    const user = await getAuthenticatedUser();
    if (!user) return NextResponse.json({ error: "Please sign in to continue." }, { status: 401 });
    const { id } = await params;
    const body = await request.json();
    await connectToDatabase();
    const album = await Album.findOne({ _id: id, owner: user.id });
    if (!album) return NextResponse.json({ error: "Album not found." }, { status: 404 });
    if (typeof body.name === "string") {
      const name = body.name.trim().slice(0, 100);
      if (!name) return NextResponse.json({ error: "Album name cannot be empty." }, { status: 400 });
      album.name = name;
    }
    if (typeof body.description === "string") album.description = body.description.trim().slice(0, 500);
    if (body.coverImageId === null) album.coverImage = null;
    else if (typeof body.coverImageId === "string") {
      const image = await Image.findOne({
        imageId: body.coverImageId, ownerTelegramId: user.telegramUserId, _id: { $in: album.imageIds }, trashedAt: null,
      }).select("_id");
      if (!image) return NextResponse.json({ error: "Choose an image in this album as its cover." }, { status: 400 });
      album.coverImage = image._id;
    }
    await album.save();
    return NextResponse.json({ album: {
      id: String(album._id), name: album.name, description: album.description,
      coverImageId: album.coverImage ? String(album.coverImage) : null,
      imageCount: album.imageIds.length, updatedAt: album.updatedAt,
    } });
  } catch (error) {
    console.error("Could not update album", error);
    return NextResponse.json({ error: "Could not update album." }, { status: 500 });
  }
}

export async function DELETE(_request: NextRequest, { params }: RouteContext) {
  try {
    const user = await getAuthenticatedUser();
    if (!user) return NextResponse.json({ error: "Please sign in to continue." }, { status: 401 });
    const { id } = await params;
    await connectToDatabase();
    const result = await Album.deleteOne({ _id: id, owner: user.id });
    if (!result.deletedCount) return NextResponse.json({ error: "Album not found." }, { status: 404 });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Could not delete album", error);
    return NextResponse.json({ error: "Could not delete album." }, { status: 500 });
  }
}
