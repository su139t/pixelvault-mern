import { NextRequest, NextResponse } from "next/server";
import { Types } from "mongoose";
import { getAuthenticatedUser } from "@/lib/auth";
import { connectToDatabase } from "@/lib/db";
import { Album } from "@/models/album";
import { Image } from "@/models/image";

type RouteContext = { params: Promise<{ id: string }> };

function readIds(body: Record<string, unknown>) {
  return Array.isArray(body.imageIds)
    ? [...new Set(body.imageIds.filter((id): id is string => typeof id === "string" && id.length > 0))].slice(0, 100)
    : [];
}

export async function POST(request: NextRequest, { params }: RouteContext) {
  try {
    const user = await getAuthenticatedUser();
    if (!user) return NextResponse.json({ error: "Please sign in to continue." }, { status: 401 });
    const { id } = await params;
    const ids = readIds(await request.json());
    if (!ids.length) return NextResponse.json({ error: "Choose at least one image." }, { status: 400 });
    await connectToDatabase();
    const [album, images] = await Promise.all([
      Album.findOne({ _id: id, owner: user.id }),
      Image.find({ imageId: { $in: ids }, ownerTelegramId: user.telegramUserId, trashedAt: null }).select("_id"),
    ]);
    if (!album) return NextResponse.json({ error: "Album not found." }, { status: 404 });
    if (images.length !== ids.length) return NextResponse.json({ error: "One or more images were not found." }, { status: 404 });
    for (const image of images) album.imageIds.addToSet(image._id);
    if (!album.coverImage && images.length) album.coverImage = images[0]._id;
    await album.save();
    return NextResponse.json({ imageCount: album.imageIds.length });
  } catch (error) {
    console.error("Could not add images to album", error);
    return NextResponse.json({ error: "Could not add images to album." }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest, { params }: RouteContext) {
  try {
    const user = await getAuthenticatedUser();
    if (!user) return NextResponse.json({ error: "Please sign in to continue." }, { status: 401 });
    const { id } = await params;
    const ids = readIds(await request.json());
    if (!ids.length) return NextResponse.json({ error: "Choose at least one image." }, { status: 400 });
    await connectToDatabase();
    const album = await Album.findOne({ _id: id, owner: user.id });
    if (!album) return NextResponse.json({ error: "Album not found." }, { status: 404 });
    const images = await Image.find({ imageId: { $in: ids }, ownerTelegramId: user.telegramUserId }).select("_id");
    const removeIds = new Set(images.map((image) => String(image._id)));
    album.imageIds = album.imageIds.filter((imageId: Types.ObjectId) => !removeIds.has(String(imageId)));
    if (album.coverImage && removeIds.has(String(album.coverImage))) {
      album.coverImage = album.imageIds[0] ?? null;
    }
    await album.save();
    return NextResponse.json({ imageCount: album.imageIds.length });
  } catch (error) {
    console.error("Could not remove images from album", error);
    return NextResponse.json({ error: "Could not remove images from album." }, { status: 500 });
  }
}
