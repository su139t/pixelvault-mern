import mongoose from 'mongoose';

const albumSchema = new mongoose.Schema({
  owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  name: { type: String, required: true, trim: true, maxlength: 100 },
  description: { type: String, default: '', maxlength: 500 },
  coverImage: { type: mongoose.Schema.Types.ObjectId, ref: 'Image', default: null },
  imageIds: { type: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Image' }], default: [] },
}, { timestamps: true });

albumSchema.index({ owner: 1, updatedAt: -1 });
export default mongoose.models.Album || mongoose.model('Album', albumSchema);
