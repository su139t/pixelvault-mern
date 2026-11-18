import mongoose from 'mongoose';

const userSchema = new mongoose.Schema({
  telegramUserId: { type: String, required: true, unique: true, index: true },
  displayName: { type: String, default: 'Telegram user' },
  username: { type: String, default: '' },
  telegramSession: { ciphertext: { type: String, required: true }, iv: { type: String, required: true }, tag: { type: String, required: true } },
}, { timestamps: true });

export default mongoose.models.User || mongoose.model('User', userSchema);
