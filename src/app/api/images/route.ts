import { randomUUID } from "node:crypto";
import { after, NextRequest, NextResponse } from "next/server";
import { Types } from "mongoose";
import { getAuthenticatedUser } from "@/lib/auth";
import { connectToDatabase } from "@/lib/db";
import { errorResponse } from "@/lib/errors";
import { prepareImage } from "@/lib/image-processing";
import { analyzeImage, getMirageModelId, getMirageSearchText, getMirageTags } from "@/lib/mirage";
import { AIMetadata, removeLegacyImageIdIndex } from "@/models/AIMetadata";
import { Album } from "@/models/album";
import { Image, removeLegacyUniqueIdIndex } from "@/models/image";
import { deleteTelegramMessages, downloadTelegramMessage, uploadTelegramDocument, withTelegramClient } from "@/lib/telegram";
import type { ImageAIMetadata, ProcessingStatus } from "@/types/mirage";

export const runtime = "nodejs";
export const maxDuration = 300;

function escapeRegex(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function uploadErrorResponse(error: unknown) {
  const message = error instanceof Error ? error.message : "";
  const isValidationError = /^(Choose a JPEG|Each image must be smaller than|This image could not be read|The image content does not match|Image dimensions are too large)/.test(message);
  if (isValidationError) return errorResponse(error, 400);
  console.error("Image upload failed", error);
  return NextResponse.json({ error: "Image upload failed. Please try again." }, { status: 500 });
}

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser();
    if (!user) return NextResponse.json({ error: "Please sign in to continue." }, { status: 401 });
    const search = request.nextUrl.searchParams.get("q")?.trim().slice(0, 100);
    const view = request.nextUrl.searchParams.get("view") ?? "photos";
    const requestedPage = Number(request.nextUrl.searchParams.get("page") ?? 1);
    const page = Number.isFinite(requestedPage) ? Math.max(1, Math.floor(requestedPage)) : 1;
    const pageSize = 50;
    const sort = request.nextUrl.searchParams.get("sort") ?? "newest";
    const sortOrder: Record<string, Record<string, 1 | -1>> = {
      newest: { createdAt: -1 }, oldest: { createdAt: 1 }, filename: { filename: 1 }, largest: { size: -1 },
    };
    await connectToDatabase();
    await removeLegacyUniqueIdIndex();
    await removeLegacyImageIdIndex();
    const filter: Record<string, unknown> = { ownerTelegramId: user.telegramUserId };
    if (view === "trash") filter.trashedAt = { $ne: null };
    else filter.trashedAt = null;
    if (view === "favorites") filter.isFavorite = true;
    if (search) {
      const regex = new RegExp(escapeRegex(search), "i");
      const aiMatches = await AIMetadata.find({ owner: user.id, searchableText: regex }).select("image").lean<any[]>();
      filter.$or = [
        { filename: regex },
        { tags: regex },
        { description: regex },
        { imageId: regex },
        { _id: { $in: aiMatches.map((metadata) => metadata.image) } },
      ];
    }
    const mimeType = request.nextUrl.searchParams.get("type");
    if (mimeType?.startsWith("image/")) filter.mimeType = mimeType;
    const dateFrom = request.nextUrl.searchParams.get("from");
    const dateTo = request.nextUrl.searchParams.get("to");
    if (dateFrom || dateTo) {
      const createdAt: Record<string, Date> = {};
      if (dateFrom && !Number.isNaN(Date.parse(dateFrom))) createdAt.$gte = new Date(dateFrom);
      if (dateTo && !Number.isNaN(Date.parse(dateTo))) createdAt.$lte = new Date(`${dateTo}T23:59:59.999`);
      if (Object.keys(createdAt).length) filter.createdAt = createdAt;
    }
    const aiStatus = request.nextUrl.searchParams.get("aiStatus");
    if (["pending", "processing", "completed", "failed"].includes(aiStatus ?? "")) {
      const aiImages = await AIMetadata.find({ owner: user.id, status: aiStatus }).select("image").lean<any[]>();
      filter._id = { $in: aiImages.map((metadata) => metadata.image) };
    }
    const total = await Image.countDocuments(filter);
    const images = await Image.find(filter).sort(sortOrder[sort] ?? sortOrder.newest).skip((page - 1) * pageSize).limit(pageSize).lean();
    const imageIds = images.map((image) => String(image._id));
    const albumRecords = imageIds.length
      ? await Album.find({ owner: user.id, imageIds: { $in: images.map((image) => image._id) } }).select("name imageIds").lean<any[]>()
      : [];
    const albumsByImage = new Map<string, string[]>();
    for (const album of albumRecords) {
      for (const albumImageId of album.imageIds ?? []) {
        const key = String(albumImageId);
        if (!imageIds.includes(key)) continue;
        const names = albumsByImage.get(key) ?? [];
        names.push(album.name);
        albumsByImage.set(key, names);
      }
    }
    const metadataRecords = images.length
      ? await AIMetadata.find({ owner: user.id, image: { $in: images.map((image) => image._id) } }).lean<any[]>()
      : [];
    const metadataByImage = new Map(metadataRecords.map((metadata) => [String(metadata.image), metadata]));
    return NextResponse.json({ images: images.map((image) => ({
      id: image.imageId,
      filename: image.filename,
      mimeType: image.mimeType,
      size: image.size,
      width: image.width,
      height: image.height,
      tags: image.tags,
      description: image.description,
      isFavorite: image.isFavorite ?? false,
      trashedAt: image.trashedAt,
      albumNames: albumsByImage.get(String(image._id)) ?? [],
      createdAt: image.createdAt,
      ai: metadataByImage.has(String(image._id))
        ? (() => {
          const metadata = metadataByImage.get(String(image._id));
          return {
            status: metadata.status as ProcessingStatus,
            modelId: metadata.modelId,
            processedAt: metadata.processedAt?.toISOString(),
            error: metadata.error || undefined,
            generatedTags: metadata.generatedTags ?? [],
            result: metadata.result ?? undefined,
          } satisfies ImageAIMetadata;
        })()
        : undefined,
    })), page, pageSize, total, hasMore: page * pageSize < total });
  } catch (error) {
    console.error("Could not load image library", error);
    return NextResponse.json({ error: "Could not load images." }, { status: 500 });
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
    await removeLegacyImageIdIndex();
    const saved: Array<{ id: string; filename: string }> = [];
    const aiJobs: Array<{ imageId: string; databaseId: Types.ObjectId; messageId: number }> = [];

    await withTelegramClient(user.telegramSession, async (client) => {
      for (const file of files) {
        const prepared = await prepareImage(file);
        const imageId = randomUUID();
        const originalCaption = `PIXELVAULT_${imageId}`;
        const thumbnailCaption = `PIXELVAULT_THUMB_${imageId}`;
        let originalMessageId: number | undefined;
        let thumbnailMessageId: number | undefined;
        let savedImageId: Types.ObjectId | undefined;
        try {
          originalMessageId = await uploadTelegramDocument(client, prepared.original, prepared.filename, originalCaption);
          thumbnailMessageId = await uploadTelegramDocument(client, prepared.thumbnail, `${imageId}.webp`, thumbnailCaption);
          const image = await Image.create({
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
          savedImageId = image._id as Types.ObjectId;
          await AIMetadata.findOneAndUpdate(
            { image: savedImageId, owner: user.id },
            {
              $set: { status: "pending", modelId: getMirageModelId(), processedAt: null, error: "" },
              $setOnInsert: { result: null, generatedTags: [], searchableText: "" },
            },
            { upsert: true, setDefaultsOnInsert: true },
          );
          saved.push({ id: imageId, filename: prepared.filename });
        } catch (error) {
          if (savedImageId) {
            await Promise.all([
              Image.deleteOne({ _id: savedImageId, ownerTelegramId: user.telegramUserId }),
              AIMetadata.deleteOne({ image: savedImageId, owner: user.id }),
            ]).catch(() => undefined);
          }
          const uploadedIds = [originalMessageId, thumbnailMessageId].filter((id): id is number => typeof id === "number");
          if (uploadedIds.length) await deleteTelegramMessages(client, uploadedIds).catch(() => undefined);
          throw error;
        }

        if (!savedImageId) throw new Error("Image record was not saved.");
        aiJobs.push({ imageId, databaseId: savedImageId, messageId: originalMessageId! });
      }
    });
    if (aiJobs.length) {
      after(async () => {
        try {
          await withTelegramClient(user.telegramSession, async (client) => {
            for (const job of aiJobs) {
              const metadataFilter = { image: job.databaseId, owner: user.id };
              try {
                await AIMetadata.updateOne(metadataFilter, {
                  $set: { status: "processing", modelId: getMirageModelId(), processedAt: null, error: "" },
                });
                const original = await downloadTelegramMessage(client, job.messageId);
                const result = await analyzeImage(original);
                const description = typeof result.reasoning === "string"
                  ? result.reasoning.trim().replace(/\s+/g, " ").slice(0, 1000)
                  : "";
                await Promise.all([
                  AIMetadata.updateOne(metadataFilter, {
                    $set: {
                      status: "completed",
                      modelId: getMirageModelId(),
                      result,
                      generatedTags: getMirageTags(result),
                      searchableText: getMirageSearchText(result),
                      processedAt: new Date(),
                      error: "",
                    },
                  }),
                  ...(description ? [Image.updateOne(
                    { _id: job.databaseId, ownerTelegramId: user.telegramUserId },
                    { $set: { description } },
                  )] : []),
                ]);
              } catch (error) {
                console.error("Mirage processing failed for uploaded image", { imageId: job.imageId, error });
                await AIMetadata.updateOne(metadataFilter, {
                  $set: {
                    status: "failed",
                    modelId: getMirageModelId(),
                    processedAt: new Date(),
                    error: "Mirage processing failed. See server logs.",
                  },
                }).catch((metadataError) => {
                  console.error("Could not save Mirage failure status", { imageId: job.imageId, error: metadataError });
                });
              }
            }
          });
        } catch (error) {
          console.error("Could not start AI processing for uploaded images", { imageIds: aiJobs.map((job) => job.imageId), error });
          await AIMetadata.updateMany(
            { image: { $in: aiJobs.map((job) => job.databaseId) }, owner: user.id, status: "pending" },
            { $set: { status: "failed", processedAt: new Date(), error: "Mirage processing failed. See server logs." } },
          );
        }
      });
    }
    return NextResponse.json({ uploaded: saved }, { status: 201 });
  } catch (error) {
    return uploadErrorResponse(error);
  }
}
