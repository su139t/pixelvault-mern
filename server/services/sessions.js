import { connectToDatabase } from '../config/db.js';
import LoginSession from '../models/LoginSession.js';
import User from '../models/User.js';
import { decryptSecret, hashToken, newToken } from './crypto.js';

export const COOKIE_NAME = 'pixelvault_session';
const sessionLifetimeMs = 7 * 24 * 60 * 60 * 1000;

export async function createWebSession(userId) {
  const token = newToken();
  await connectToDatabase();
  await LoginSession.create({ tokenHash: hashToken(token), userId, expiresAt: new Date(Date.now() + sessionLifetimeMs) });
  return token;
}

export async function findAuthenticatedUser(token) {
  if (!token) return null;
  await connectToDatabase();
  const session = await LoginSession.findOne({ tokenHash: hashToken(token), expiresAt: { $gt: new Date() } }).lean();
  if (!session) return null;
  const user = await User.findById(session.userId).lean();
  if (!user) return null;
  return { id: String(user._id), telegramUserId: user.telegramUserId, displayName: user.displayName, username: user.username, telegramSession: decryptSecret(user.telegramSession) };
}

export async function deleteWebSession(token) {
  await connectToDatabase();
  await LoginSession.deleteOne({ tokenHash: hashToken(token) });
}
