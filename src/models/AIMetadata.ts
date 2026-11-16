import { model, models, Schema } from "mongoose";
import type { MirageResult, ProcessingStatus } from "@/types/mirage";

const aiMetadataSchema = new Schema({
  image: { type: Schema.Types.ObjectId, ref: "Image", required: true },
  owner: { type: Schema.Types.ObjectId, ref: "User", required: true },
  status: { type: String, enum: ["pending", "processing", "completed", "failed"], default: "pending", required: true },
  modelId: { type: String, required: true },
  result: { type: Schema.Types.Mixed, default: null },
  generatedTags: { type: [String], default: [] },
  searchableText: { type: String, default: "" },
  processedAt: { type: Date, default: null },
  error: { type: String, default: "" },
}, { timestamps: true });

aiMetadataSchema.index({ owner: 1, image: 1 }, { unique: true });

export type AIMetadataRecord = {
  image: Schema.Types.ObjectId;
  owner: Schema.Types.ObjectId;
  status: ProcessingStatus;
  modelId: string;
  result: MirageResult | null;
  generatedTags: string[];
  searchableText: string;
  processedAt: Date | null;
  error: string;
};

export const AIMetadata = models.AIMetadata || model("AIMetadata", aiMetadataSchema);

type LegacyAIMetadataIndexMigration = typeof globalThis & {
  pixelVaultLegacyAIMetadataIndexMigration?: Promise<void>;
};
const migrationState = globalThis as LegacyAIMetadataIndexMigration;

export async function removeLegacyImageIdIndex() {
  migrationState.pixelVaultLegacyAIMetadataIndexMigration ??= (async () => {
    let indexes;
    try {
      indexes = await AIMetadata.collection.indexes();
    } catch (error) {
      if ((error as { code?: number }).code === 26) return; // Collection does not exist yet.
      throw error;
    }

    // Older builds indexed imageId even though current metadata uses `image`.
    // Since these documents have no imageId value, Mongo treats each as null
    // and rejects the second upsert with E11000.
    const legacyIndex = indexes.find((index) =>
      index.name === "imageId_1" || (index.unique && index.key?.imageId === 1 && Object.keys(index.key).length === 1),
    );
    if (legacyIndex?.name) await AIMetadata.collection.dropIndex(legacyIndex.name);
  })();

  try {
    await migrationState.pixelVaultLegacyAIMetadataIndexMigration;
  } catch (error) {
    migrationState.pixelVaultLegacyAIMetadataIndexMigration = undefined;
    throw error;
  }
}
