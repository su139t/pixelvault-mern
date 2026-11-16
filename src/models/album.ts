import { model, models, Schema } from "mongoose";

const albumSchema = new Schema({
  owner: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
  name: { type: String, required: true, trim: true, maxlength: 100 },
  description: { type: String, default: "", maxlength: 500 },
  coverImage: { type: Schema.Types.ObjectId, ref: "Image", default: null },
  imageIds: { type: [Schema.Types.ObjectId], ref: "Image", default: [] },
}, { timestamps: true });

albumSchema.index({ owner: 1, updatedAt: -1 });

export const Album = models.Album || model("Album", albumSchema);
