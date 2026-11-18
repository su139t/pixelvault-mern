import mongoose from 'mongoose';

const secret = { ciphertext: { type: String, required: true }, iv: { type: String, required: true }, tag: { type: String, required: true } };
const pendingSchema = new mongoose.Schema({
  challengeId: { type: String, required: true, unique: true, index: true },
  mode: { type: String, enum: ['phone'], required: true }, phone: { type: String, required: true },
  phase: { type: String, enum: ['code', 'password', 'complete', 'error'], required: true }, message: { type: String, required: true },
  phoneCodeHash: { type: String, required: true }, telegramSession: secret,
  webToken: { ciphertext: String, iv: String, tag: String }, expiresAt: { type: Date, required: true, index: { expires: 0 } },
}, { timestamps: true });

export default mongoose.models.PendingTelegramAuth || mongoose.model('PendingTelegramAuth', pendingSchema);
