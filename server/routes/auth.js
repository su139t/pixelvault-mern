import { randomUUID } from 'node:crypto';
import { Router } from 'express';
import { Api } from 'teleproto';
import PendingTelegramAuth from '../models/PendingTelegramAuth.js';
import User from '../models/User.js';
import { connectToDatabase } from '../config/db.js';
import { decryptSecret, encryptSecret } from '../services/crypto.js';
import { COOKIE_NAME, createWebSession, deleteWebSession, findAuthenticatedUser } from '../services/sessions.js';
import { createTelegramClient, telegramCredentials } from '../services/telegram.js';

const router = Router();
const lifetime = 10 * 60 * 1000;
const qrChallenges = new Map();

function sessionCookie(res, token) {
  if (!token) return;
  res.cookie(COOKIE_NAME, token, {
    httpOnly: true, secure: process.env.NODE_ENV === 'production',
    sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
    path: '/', maxAge: 7 * 24 * 60 * 60 * 1000,
  });
}

function publicChallenge(challenge) {
  return { id: challenge.challengeId || challenge.id, mode: challenge.mode, phase: challenge.phase, message: challenge.message, ...(challenge.qrUrl ? { qrUrl: challenge.qrUrl } : {}) };
}

function safeLoginError(error) {
  const text = String(error?.errorMessage || error?.message || '').toUpperCase();
  if (text.includes('PHONE_CODE_INVALID') || text.includes('PHONE_CODE_EXPIRED') || text.includes('PASSWORD_HASH_INVALID')) return 'Telegram rejected that login code or password. Check it and try again.';
  if (text.includes('PHONE_NUMBER_INVALID')) return 'Telegram rejected that phone number. Check the country code and try again.';
  if (text.includes('TELEGRAM_API_ID') || text.includes('TELEGRAM_API_HASH')) return 'Telegram authentication is not configured on the server.';
  if (text.includes('SESSION_ENCRYPTION_KEY')) return 'Session encryption is not configured correctly on the server.';
  if (text.includes('MONGODB_URI')) return 'Database authentication is not configured on the server.';
  return 'Telegram login failed. Please try again or wait before retrying.';
}

async function saveTelegramUser(client) {
  const me = await client.getMe();
  const user = await User.findOneAndUpdate(
    { telegramUserId: String(me.id) },
    { $set: {
      displayName: [me.firstName, me.lastName].filter(Boolean).join(' ') || 'Telegram user',
      username: me.username || '', telegramSession: encryptSecret(client.session.save()),
    } },
    { returnDocument: 'after', upsert: true, setDefaultsOnInsert: true },
  );
  return user;
}

async function beginPhoneLogin(phone) {
  await connectToDatabase();
  const challengeId = randomUUID();
  const client = createTelegramClient();
  try {
    await client.connect();
    const sent = await client.sendCode(telegramCredentials(), phone);
    const challenge = await PendingTelegramAuth.create({
      challengeId, mode: 'phone', phone, phase: 'code', message: 'Enter the login code sent by Telegram.',
      phoneCodeHash: sent.phoneCodeHash, telegramSession: encryptSecret(client.session.save()),
      expiresAt: new Date(Date.now() + lifetime),
    });
    return publicChallenge(challenge);
  } finally { await client.disconnect().catch(() => undefined); }
}

async function beginQrLogin() {
  for (const [id, item] of qrChallenges) if (item.expiresAt < Date.now()) qrChallenges.delete(id);
  if (qrChallenges.size >= 5) throw new Error('Too many login attempts are in progress. Wait a few minutes and retry.');
  const challenge = { id: randomUUID(), mode: 'qr', phase: 'starting', message: 'Preparing a Telegram QR code…', expiresAt: Date.now() + lifetime, abortController: new AbortController() };
  qrChallenges.set(challenge.id, challenge);
  const client = createTelegramClient();
  void (async () => {
    try {
      await client.connect();
      await client.signInUserWithQrCode(telegramCredentials(), {
        qrCode: async ({ token }) => { challenge.qrUrl = `tg://login?token=${token.toString('base64url')}`; challenge.phase = 'qr'; challenge.message = 'Scan this code with Telegram on your phone.'; },
        password: async () => new Promise((resolve) => { challenge.phase = 'password'; challenge.message = 'Enter your Telegram 2-step verification password.'; challenge.answer = resolve; }),
        onError: (error) => { throw error; }, abortSignal: challenge.abortController.signal,
      });
      const user = await saveTelegramUser(client);
      challenge.webToken = await createWebSession(String(user._id));
      challenge.phase = 'complete'; challenge.message = 'Signed in successfully.';
    } catch (error) {
      if (error?.name !== 'AbortError') { challenge.phase = 'error'; challenge.message = safeLoginError(error); }
    } finally { await client.disconnect().catch(() => undefined); }
  })();
  return publicChallenge(challenge);
}

router.post(['/telegram/send-code', '/login'], async (req, res, next) => {
  try {
    if (req.body?.mode === 'qr') return res.status(202).json(await beginQrLogin());
    const phone = String(req.body?.phone || '').trim();
    if (!/^\+?[0-9 ()-]{7,24}$/.test(phone)) return res.status(400).json({ error: 'Enter a phone number with country code.' });
    res.status(202).json(await beginPhoneLogin(phone));
  } catch (error) { error.status = 400; next(error); }
});

router.post(['/telegram/verify-code', '/verify'], async (req, res, next) => {
  try {
    const challengeId = String(req.body?.challengeId || '');
    const value = String(req.body?.value || '').trim();
    if (!challengeId || !value || value.length > 256) return res.status(400).json({ error: 'Enter the value requested by Telegram.' });
    const qr = qrChallenges.get(challengeId);
    if (qr?.phase === 'password' && typeof qr.answer === 'function') {
      qr.phase = 'starting'; qr.message = 'Verifying your Telegram password…'; qr.answer(value); qr.answer = undefined;
      return res.json({ id: qr.id, mode: 'qr', phase: qr.phase, message: qr.message });
    }
    const challenge = await PendingTelegramAuth.findOne({ challengeId, expiresAt: { $gt: new Date() } });
    if (!challenge) return res.status(404).json({ error: 'This login attempt expired. Start again.' });
    const client = createTelegramClient(decryptSecret(challenge.telegramSession));
    try {
      await client.connect();
      if (challenge.phase === 'code') {
        try {
          await client.invoke(new Api.auth.SignIn({ phoneNumber: challenge.phone, phoneCodeHash: challenge.phoneCodeHash, phoneCode: value }));
        } catch (error) {
          if (error?.errorMessage !== 'SESSION_PASSWORD_NEEDED') throw error;
          challenge.phase = 'password'; challenge.message = 'Enter your Telegram 2-step verification password.';
          challenge.telegramSession = encryptSecret(client.session.save()); await challenge.save();
          return res.json(publicChallenge(challenge));
        }
      } else if (challenge.phase === 'password') {
        await client.signInWithPassword(telegramCredentials(), { password: async () => value, onError: async () => true });
      } else return res.status(400).json({ error: 'This login attempt is no longer waiting for an answer.' });
      const user = await saveTelegramUser(client);
      const token = await createWebSession(String(user._id));
      challenge.phase = 'complete'; challenge.message = 'Signed in successfully.'; challenge.telegramSession = encryptSecret(client.session.save()); challenge.webToken = encryptSecret(token);
      await challenge.save(); sessionCookie(res, token);
      return res.json(publicChallenge(challenge));
    } catch (error) {
      challenge.phase = 'error'; challenge.message = safeLoginError(error); challenge.telegramSession = encryptSecret(client.session.save()); await challenge.save();
      return res.status(400).json({ error: challenge.message });
    } finally { await client.disconnect().catch(() => undefined); }
  } catch (error) { next(error); }
});

router.get(['/telegram/challenge', '/verify'], async (req, res, next) => {
  try {
    const id = String(req.query.id || '');
    const qr = qrChallenges.get(id);
    if (qr && qr.expiresAt > Date.now()) {
      if (qr.webToken) sessionCookie(res, qr.webToken);
      return res.json(publicChallenge(qr));
    }
    const challenge = await PendingTelegramAuth.findOne({ challengeId: id, expiresAt: { $gt: new Date() } });
    if (!challenge) return res.status(404).json({ error: 'This login attempt expired. Start again.' });
    if (challenge.phase === 'complete' && challenge.webToken?.ciphertext) sessionCookie(res, decryptSecret(challenge.webToken));
    return res.json(publicChallenge(challenge));
  } catch (error) { next(error); }
});

router.delete(['/telegram/challenge', '/verify'], async (req, res) => {
  const id = String(req.query.id || '');
  const qr = qrChallenges.get(id);
  if (qr) { qr.answer?.(''); qr.abortController.abort(); qrChallenges.delete(id); }
  else { await connectToDatabase(); await PendingTelegramAuth.deleteOne({ challengeId: id }); }
  res.json({ ok: true });
});

router.get('/me', async (req, res, next) => {
  try {
    const user = await findAuthenticatedUser(req.cookies?.[COOKIE_NAME]);
    res.json({ user: user ? { displayName: user.displayName, username: user.username } : null });
  } catch (error) { next(error); }
});

router.post('/logout', async (req, res, next) => {
  try {
    const token = req.cookies?.[COOKIE_NAME];
    if (token) await deleteWebSession(token);
    res.clearCookie(COOKIE_NAME, { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax', path: '/' });
    res.json({ ok: true });
  } catch (error) { next(error); }
});

export default router;
