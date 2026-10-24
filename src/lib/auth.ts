import { cookies } from "next/headers";
import { connectToDatabase } from "@/lib/db";
import { decryptSecret, hashToken, newToken } from "@/lib/crypto";
import { LoginSession } from "@/models/login-session";
import { User } from "@/models/user";

export const COOKIE_NAME = "pixelvault_session";
const sessionLifetimeMs = 7 * 24 * 60 * 60 * 1000;

export async function createWebSession(userId: string) {
  const token = newToken();
  await connectToDatabase();
  await LoginSession.create({ tokenHash: hashToken(token), userId, expiresAt: new Date(Date.now() + sessionLifetimeMs) });
  return token;
}

export async function getAuthenticatedUser() {
  const token = (await cookies()).get(COOKIE_NAME)?.value;
  if (!token) return null;
  await connectToDatabase();
  const session = await LoginSession.findOne({ tokenHash: hashToken(token), expiresAt: { $gt: new Date() } }).lean<any>();
  if (!session) return null;
  const user = await User.findById(session.userId).lean<any>();
  if (!user) return null;
  return {
    id: String(user._id),
    telegramUserId: user.telegramUserId,
    displayName: user.displayName,
    username: user.username,
    telegramSession: decryptSecret(user.telegramSession),
  };
}

export async function requireUser() {
  const user = await getAuthenticatedUser();
  if (!user) throw new Error("Please sign in to continue.");
  return user;
}

export async function deleteWebSession(token: string) {
  await connectToDatabase();
  await LoginSession.deleteOne({ tokenHash: hashToken(token) });
}
