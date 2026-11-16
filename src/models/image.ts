import { model, models, Schema } from "mongoose";

const imageSchema = new Schema({
  imageId: { type: String, required: true, unique: true, index: true },
  ownerTelegramId: { type: String, required: true, index: true },
  filename: { type: String, required: true },
  mimeType: { type: String, required: true },
  size: { type: Number, required: true },
  width: { type: Number, required: true },
  height: { type: Number, required: true },
  originalMessageId: { type: Number, required: true },
  thumbnailMessageId: { type: Number, required: true },
  tags: { type: [String], default: [] },
  description: { type: String, default: "" },
  isFavorite: { type: Boolean, default: false, index: true },
  trashedAt: { type: Date, default: null, index: true },
}, { timestamps: true });

imageSchema.index({ ownerTelegramId: 1, filename: "text", tags: "text", description: "text" });

export const Image = models.Image || model("Image", imageSchema);

type LegacyIndexMigration = typeof globalThis & { pixelVaultLegacyImageIndexMigration?: Promise<void> };
const migrationState = globalThis as LegacyIndexMigration;

export async function removeLegacyUniqueIdIndex() {
  migrationState.pixelVaultLegacyImageIndexMigration ??= (async () => {
    let indexes;
    try {
      indexes = await Image.collection.indexes();
    } catch (error) {
      if ((error as { code?: number }).code === 26) return; // Collection does not exist yet.
      throw error;
    }

    const legacyIndex = indexes.find((index) =>
      index.unique && index.key?.uniqueId === 1 && Object.keys(index.key).length === 1,
    );
    if (legacyIndex?.name) await Image.collection.dropIndex(legacyIndex.name);
  })();

  try {
    await migrationState.pixelVaultLegacyImageIndexMigration;
  } catch (error) {
    migrationState.pixelVaultLegacyImageIndexMigration = undefined;
    throw error;
  }
}
