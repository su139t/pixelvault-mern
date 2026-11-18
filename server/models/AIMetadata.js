import mongoose from 'mongoose';

const aiMetadataSchema = new mongoose.Schema({
  image: { type: mongoose.Schema.Types.ObjectId, ref: 'Image', required: true },
  owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  status: { type: String, enum: ['pending', 'processing', 'completed', 'failed'], default: 'pending', required: true },
  modelId: { type: String, required: true }, result: { type: mongoose.Schema.Types.Mixed, default: null },
  generatedTags: { type: [String], default: [] }, searchableText: { type: String, default: '' },
  ocrText: { type: String, default: '' },
  processedAt: { type: Date, default: null }, error: { type: String, default: '' },
}, { timestamps: true });

aiMetadataSchema.index({ owner: 1, image: 1 }, { unique: true });
export default mongoose.models.AIMetadata || mongoose.model('AIMetadata', aiMetadataSchema);
