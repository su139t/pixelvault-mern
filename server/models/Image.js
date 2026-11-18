import mongoose from 'mongoose';

const imageSchema = new mongoose.Schema({
  imageId: { type: String, required: true, unique: true, index: true },
  ownerTelegramId: { type: String, required: true, index: true },
  filename: { type: String, required: true }, mimeType: { type: String, required: true },
  size: { type: Number, required: true }, width: { type: Number, required: true }, height: { type: Number, required: true },
  originalMessageId: { type: Number, required: true }, thumbnailMessageId: { type: Number, required: true },
  tags: { type: [String], default: [] }, description: { type: String, default: '' },
  isFavorite: { type: Boolean, default: false, index: true }, trashedAt: { type: Date, default: null, index: true },
}, { timestamps: true });

imageSchema.index({ ownerTelegramId: 1, filename: 'text', tags: 'text', description: 'text' });
export default mongoose.models.Image || mongoose.model('Image', imageSchema);
