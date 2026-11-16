import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth";
import { connectToDatabase } from "@/lib/db";
import { Album } from "@/models/album";
import { Image } from "@/models/image";

export async function GET() {
  try {
    const user = await getAuthenticatedUser();
    if (!user) return NextResponse.json({ error: "Please sign in to continue." }, { status: 401 });
    await connectToDatabase();
    const albums = await Album.find({ owner: user.id }).sort({ updatedAt: -1 }).lean<any[]>();
    const images = await Image.find({
      _id: { $in: albums.flatMap((album) => album.imageIds) }, ownerTelegramId: user.telegramUserId, trashedAt: null,
    }).select("_id imageId").lean<any[]>();
    const visibleById = new Map(images.map((image) => [String(image._id), image]));
    return NextResponse.json({ albums: albums.map((album) => ({
      id: String(album._id), name: album.name, description: album.description,
      coverImageId: album.coverImage && visibleById.has(String(album.coverImage))
        ? visibleById.get(String(album.coverImage))?.imageId
        : images.find((image) => album.imageIds.some((id: unknown) => String(id) === String(image._id)))?.imageId ?? null,
      imageCount: album.imageIds.filter((id: unknown) => visibleById.has(String(id))).length, updatedAt: album.updatedAt,
    })) });
  } catch (error) {
    console.error("Could not load albums", error);
    return NextResponse.json({ error: "Could not load albums." }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser();
    if (!user) return NextResponse.json({ error: "Please sign in to continue." }, { status: 401 });
    const body = await request.json();
    const name = typeof body.name === "string" ? body.name.trim().slice(0, 100) : "";
    const description = typeof body.description === "string" ? body.description.trim().slice(0, 500) : "";
    if (!name) return NextResponse.json({ error: "Enter an album name." }, { status: 400 });
    await connectToDatabase();
    const album = await Album.create({ owner: user.id, name, description });
    return NextResponse.json({ album: {
      id: String(album._id), name: album.name, description: album.description,
      coverImageId: null, imageCount: 0, updatedAt: album.updatedAt,
    } }, { status: 201 });
  } catch (error) {
    console.error("Could not create album", error);
    return NextResponse.json({ error: "Could not create album." }, { status: 500 });
  }
}
