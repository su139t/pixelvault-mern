import { model, models, Schema } from "mongoose";

const userSchema = new Schema({
  telegramUserId: { type: String, required: true, unique: true, index: true },
  displayName: { type: String, default: "Telegram user" },
  username: { type: String, default: "" },
  telegramSession: {
    ciphertext: { type: String, required: true },
    iv: { type: String, required: true },
    tag: { type: String, required: true },
  },
}, { timestamps: true });

export type UserDocument = {
  _id: Schema.Types.ObjectId;
  telegramUserId: string;
  displayName: string;
  username: string;
  telegramSession: { ciphertext: string; iv: string; tag: string };
};

export const User = models.User || model("User", userSchema);
