import { model, models, Schema } from "mongoose";

const pendingTelegramAuthSchema = new Schema({
  challengeId: { type: String, required: true, unique: true, index: true },
  mode: { type: String, enum: ["phone"], required: true },
  phone: { type: String, required: true },
  phase: { type: String, enum: ["code", "password", "complete", "error"], required: true },
  message: { type: String, required: true },
  phoneCodeHash: { type: String, required: true },
  telegramSession: {
    ciphertext: { type: String, required: true },
    iv: { type: String, required: true },
    tag: { type: String, required: true },
  },
  webToken: {
    ciphertext: { type: String },
    iv: { type: String },
    tag: { type: String },
  },
  expiresAt: { type: Date, required: true, index: { expires: 0 } },
}, { timestamps: true });

export const PendingTelegramAuth = models.PendingTelegramAuth || model("PendingTelegramAuth", pendingTelegramAuthSchema);
