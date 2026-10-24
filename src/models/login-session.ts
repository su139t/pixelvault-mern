import { model, models, Schema } from "mongoose";

const loginSessionSchema = new Schema({
  tokenHash: { type: String, required: true, unique: true, index: true },
  userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
  expiresAt: { type: Date, required: true, index: { expires: 0 } },
}, { timestamps: true });

export const LoginSession = models.LoginSession || model("LoginSession", loginSessionSchema);
