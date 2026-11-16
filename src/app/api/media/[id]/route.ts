import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth";
import { connectToDatabase } from "@/lib/db";
import { Image } from "@/models/image";
import { downloadTelegramMessage, withTelegramClient } from "@/lib/telegram";

export const runtime = "nodejs";
export const maxDuration = 300;

type ThumbnailCache = typeof globalThis & {
  pixelVaultThumbnailCache?: { entries: Map<string, Buffer>; bytes: number };
};
const thumbnailCache = ((globalThis as ThumbnailCache).pixelVaultThumbnailCache ??= { entries: new Map(), bytes: 0 });
const MAX_THUMBNAIL_CACHE_BYTES = 32 * 1024 * 1024;

function cacheThumbnail(key: string, bytes: Buffer) {
  if (bytes.byteLength > 512 * 1024) return;
  const existing = thumbnailCache.entries.get(key);
  if (existing) thumbnailCache.bytes -= existing.byteLength;
  thumbnailCache.entries.set(key, bytes);
  thumbnailCache.bytes += bytes.byteLength;
  while (thumbnailCache.bytes > MAX_THUMBNAIL_CACHE_BYTES && thumbnailCache.entries.size) {
    const oldestKey = thumbnailCache.entries.keys().next().value;
    if (!oldestKey) break;
    const oldest = thumbnailCache.entries.get(oldestKey);
    if (oldest) thumbnailCache.bytes -= oldest.byteLength;
    thumbnailCache.entries.delete(oldestKey);
  }
}

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await getAuthenticatedUser();
  if (!user) return NextResponse.json({ error: "Please sign in to continue." }, { status: 401 });
  const { id } = await params;
  await connectToDatabase();
  const image = await Image.findOne({ imageId: id, ownerTelegramId: user.telegramUserId }).lean<any>();
  if (!image) return NextResponse.json({ error: "Image not found." }, { status: 404 });
  const isThumbnail = request.nextUrl.searchParams.get("size") === "thumbnail";
  const inline = request.nextUrl.searchParams.get("inline") === "true";
  try {
    const messageId = isThumbnail ? image.thumbnailMessageId : image.originalMessageId;
    const cacheKey = `${user.telegramUserId}:${image.imageId}:${messageId}`;
    let bytes = isThumbnail ? thumbnailCache.entries.get(cacheKey) : undefined;
    if (!bytes) {
      bytes = await withTelegramClient(user.telegramSession, (client) => downloadTelegramMessage(client, messageId));
      if (isThumbnail) cacheThumbnail(cacheKey, bytes);
    } else {
      thumbnailCache.entries.delete(cacheKey);
      thumbnailCache.entries.set(cacheKey, bytes);
    }
    return new NextResponse(new Uint8Array(bytes), {
      headers: {
        "Content-Type": isThumbnail ? "image/webp" : image.mimeType,
        "Content-Length": String(bytes.byteLength),
        "Cache-Control": "private, max-age=300",
        "X-Content-Type-Options": "nosniff",
        "Content-Disposition": isThumbnail || inline ? "inline" : `attachment; filename*=UTF-8''${encodeURIComponent(image.filename)}`,
      },
    });
  } catch {
    return NextResponse.json({ error: "Could not load this image from Telegram." }, { status: 502 });
  }
}
