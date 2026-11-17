import { randomUUID } from "node:crypto";
import { Api } from "teleproto";
import { createWebSession } from "@/lib/auth";
import { decryptSecret, encryptSecret } from "@/lib/crypto";
import { connectToDatabase } from "@/lib/db";
import { safeErrorMessage } from "@/lib/errors";
import { createTelegramClient, telegramCredentials } from "@/lib/telegram";
import { PendingTelegramAuth } from "@/models/PendingTelegramAuth";
import { User } from "@/models/user";

type LoginPhase = "starting" | "qr" | "code" | "password" | "complete" | "error";
type QrChallenge = { id: string; mode: "qr"; phone: string; phase: LoginPhase; message: string; qrUrl?: string; answer?: (value: string) => void; abortController?: AbortController; webToken?: string; expiresAt: number };

const globalChallenges = globalThis as typeof globalThis & { pixelVaultQrChallenges?: Map<string, QrChallenge> };
const qrChallenges = (globalChallenges.pixelVaultQrChallenges ??= new Map());
const challengeLifetimeMs = 10 * 60 * 1000;

function publicPhone(challenge: { challengeId?: string; id?: string; mode: "phone"; phase: LoginPhase; message: string }) {
  return { id: challenge.challengeId ?? challenge.id, mode: challenge.mode, phase: challenge.phase, message: challenge.message };
}

function publicQr(challenge: QrChallenge) {
  return { id: challenge.id, mode: challenge.mode, phase: challenge.phase, message: challenge.message, qrUrl: challenge.qrUrl };
}

export async function beginTelegramLogin(phone: string) {
  await connectToDatabase();
  const challengeId = randomUUID();
  const client = createTelegramClient();
  try {
    await client.connect();
    const sent = await client.sendCode(telegramCredentials(), phone);
    await PendingTelegramAuth.create({ challengeId, mode: "phone", phone, phase: "code", message: "Enter the login code sent by Telegram.", phoneCodeHash: sent.phoneCodeHash, telegramSession: encryptSecret(client.session.save()), expiresAt: new Date(Date.now() + challengeLifetimeMs) });
    return { id: challengeId, mode: "phone" as const, phase: "code" as const, message: "Enter the login code sent by Telegram." };
  } catch (error) {
    throw new Error(safeErrorMessage(error));
  } finally {
    await client.disconnect().catch(() => undefined);
  }
}

export function beginTelegramQrLogin() {
  const challenge = createQrChallenge();
  challenge.abortController = new AbortController();
  startQrLogin(challenge);
  return challenge;
}

async function loadPhoneChallenge(id: string) {
  await connectToDatabase();
  const challenge = await PendingTelegramAuth.findOne({ challengeId: id, expiresAt: { $gt: new Date() } });
  if (!challenge) throw new Error("This login attempt expired. Start again.");
  return challenge;
}

async function completePhoneLogin(challenge: any, client: any) {
  const me = await client.getMe();
  const user = await User.findOneAndUpdate({ telegramUserId: String(me.id) }, { $set: { displayName: [me.firstName, me.lastName].filter(Boolean).join(" ") || "Telegram user", username: me.username || "", telegramSession: encryptSecret(client.session.save()) } }, { returnDocument: "after", upsert: true, setDefaultsOnInsert: true });
  const webToken = await createWebSession(String(user._id));
  await PendingTelegramAuth.updateOne({ _id: challenge._id }, { $set: { phase: "complete", message: "Signed in successfully.", webToken: encryptSecret(webToken), telegramSession: encryptSecret(client.session.save()) } });
}

export async function submitLoginAnswer(id: string, value: string) {
  const challenge = await loadPhoneChallenge(id);
  const client = createTelegramClient(decryptSecret(challenge.telegramSession));
  try {
    await client.connect();
    if (challenge.phase === "code") {
      try {
        await client.invoke(new Api.auth.SignIn({ phoneNumber: challenge.phone, phoneCodeHash: challenge.phoneCodeHash, phoneCode: value }));
      } catch (error) {
        if ((error as { errorMessage?: string }).errorMessage !== "SESSION_PASSWORD_NEEDED") throw error;
        const next = { challengeId: challenge.challengeId, mode: "phone" as const, phase: "password" as const, message: "Enter your Telegram 2-step verification password." };
        await PendingTelegramAuth.updateOne({ _id: challenge._id }, { $set: { ...next, telegramSession: encryptSecret(client.session.save()) } });
        return publicPhone(next);
      }
    } else if (challenge.phase === "password") {
      await client.signInWithPassword(telegramCredentials(), { password: async () => value, onError: async () => true });
    } else {
      throw new Error("Wait for Telegram to request the next login step.");
    }
    await completePhoneLogin(challenge, client);
    return publicPhone({ challengeId: challenge.challengeId, mode: "phone", phase: "complete", message: "Signed in successfully." });
  } catch (error) {
    const message = safeErrorMessage(error);
    await PendingTelegramAuth.updateOne({ _id: challenge._id }, { $set: { phase: "error", message, telegramSession: encryptSecret(client.session.save()) } });
    throw new Error(message);
  } finally {
    await client.disconnect().catch(() => undefined);
  }
}

export async function getLoginChallenge(id: string) {
  const qr = getQrChallenge(id);
  if (qr) return qr;
  await connectToDatabase();
  return PendingTelegramAuth.findOne({ challengeId: id, expiresAt: { $gt: new Date() } });
}

export async function getWebToken(challenge: any) {
  return challenge.webToken?.ciphertext ? decryptSecret(challenge.webToken) : challenge.webToken;
}

export function publicChallenge(challenge: any) {
  return challenge.mode === "qr" ? publicQr(challenge) : publicPhone(challenge);
}

export async function cancelLoginChallenge(id: string) {
  const qr = getQrChallenge(id);
  if (qr) {
    qr.answer?.("");
    qr.abortController?.abort();
    qrChallenges.delete(id);
    return;
  }
  await connectToDatabase();
  await PendingTelegramAuth.deleteOne({ challengeId: id });
}

function getQrChallenge(id: string) {
  cleanQrChallenges();
  return qrChallenges.get(id);
}

function cleanQrChallenges() {
  const now = Date.now();
  for (const [id, challenge] of qrChallenges) {
    if (challenge.expiresAt < now) {
      challenge.answer?.("");
      challenge.abortController?.abort();
      qrChallenges.delete(id);
    }
  }
}

function createQrChallenge() {
  cleanQrChallenges();
  if (qrChallenges.size >= 5) throw new Error("Too many login attempts are in progress. Wait a few minutes and retry.");
  const challenge: QrChallenge = { id: randomUUID(), mode: "qr", phone: "", phase: "starting", message: "Preparing a Telegram QR code…", expiresAt: Date.now() + challengeLifetimeMs };
  qrChallenges.set(challenge.id, challenge);
  return challenge;
}

function startQrLogin(challenge: QrChallenge) {
  const client = createTelegramClient();
  void (async () => {
    try {
      await client.connect();
      await (client as any).signInUserWithQrCode(telegramCredentials(), { qrCode: async ({ token }: { token: Buffer }) => { challenge.qrUrl = `tg://login?token=${token.toString("base64url")}`; challenge.phase = "qr"; challenge.message = "Scan this code with Telegram on your phone."; }, password: async () => new Promise<string>((resolve) => { challenge.phase = "password"; challenge.message = "Enter your Telegram 2-step verification password."; challenge.answer = resolve; }), onError: (error: unknown) => { throw error; }, abortSignal: challenge.abortController?.signal });
      const me = await client.getMe();
      await connectToDatabase();
      const user = await User.findOneAndUpdate({ telegramUserId: String(me.id) }, { $set: { displayName: [me.firstName, me.lastName].filter(Boolean).join(" ") || "Telegram user", username: me.username || "", telegramSession: encryptSecret(client.session.save()) } }, { returnDocument: "after", upsert: true, setDefaultsOnInsert: true });
      challenge.webToken = await createWebSession(String(user._id));
      challenge.phase = "complete";
      challenge.message = "Signed in successfully.";
    } catch (error) {
      if ((error as { name?: string })?.name !== "AbortError") { challenge.phase = "error"; challenge.message = safeErrorMessage(error); }
    } finally {
      await client.disconnect().catch(() => undefined);
    }
  })();
}
