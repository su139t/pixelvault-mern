import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth";
import { connectToDatabase } from "@/lib/db";
import { Image } from "@/models/image";
import { downloadTelegramMessage, withTelegramClient } from "@/lib/telegram";

export const runtime = "nodejs";
export const maxDuration = 300;

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await getAuthenticatedUser();
  if (!user) return NextResponse.json({ error: "Please sign in to continue." }, { status: 401 });
  const { id } = await params;
  await connectToDatabase();
  const image = await Image.findOne({ imageId: id, ownerTelegramId: user.telegramUserId }).lean<any>();
  if (!image) return NextResponse.json({ error: "Image not found." }, { status: 404 });
  const isThumbnail = request.nextUrl.searchParams.get("size") === "thumbnail";
  try {
    const messageId = isThumbnail ? image.thumbnailMessageId : image.originalMessageId;
    const bytes = await withTelegramClient(user.telegramSession, (client) => downloadTelegramMessage(client, messageId));
    return new NextResponse(new Uint8Array(bytes), {
      headers: {
        "Content-Type": isThumbnail ? "image/webp" : image.mimeType,
        "Content-Length": String(bytes.byteLength),
        "Cache-Control": "private, max-age=300",
        "X-Content-Type-Options": "nosniff",
        "Content-Disposition": isThumbnail ? "inline" : `attachment; filename*=UTF-8''${encodeURIComponent(image.filename)}`,
      },
    });
  } catch {
    return NextResponse.json({ error: "Could not load this image from Telegram." }, { status: 502 });
  }
}
