import { randomUUID } from "node:crypto";
import { createWebSession } from "@/lib/auth";
import { encryptSecret } from "@/lib/crypto";
import { connectToDatabase } from "@/lib/db";
import { safeErrorMessage } from "@/lib/errors";
import { User } from "@/models/user";
import { createTelegramClient, telegramCredentials } from "@/lib/telegram";

type LoginPhase = "starting" | "qr" | "code" | "password" | "complete" | "error";
type Challenge = {
  id: string;
  mode: "phone" | "qr";
  phone: string;
  phase: LoginPhase;
  message: string;
  qrUrl?: string;
  answer?: (value: string) => void;
  abortController?: AbortController;
  webToken?: string;
  expiresAt: number;
};

const globalChallenges = globalThis as typeof globalThis & { pixelVaultLoginChallenges?: Map<string, Challenge> };
const challenges = (globalChallenges.pixelVaultLoginChallenges ??= new Map());
const challengeLifetimeMs = 10 * 60 * 1000;

function cleanExpiredChallenges() {
  const now = Date.now();
  for (const [id, challenge] of challenges) {
    if (challenge.expiresAt < now) {
      challenge.answer?.("");
      challenge.abortController?.abort();
      challenges.delete(id);
    }
  }
}

export function getLoginChallenge(id: string) {
  cleanExpiredChallenges();
  return challenges.get(id);
}

export async function beginTelegramLogin(phone: string) {
  const challenge = createChallenge("phone", phone);
  startPhoneLogin(challenge);
  return challenge;
}

export async function beginTelegramQrLogin() {
  const challenge = createChallenge("qr", "");
  challenge.abortController = new AbortController();
  startQrLogin(challenge);
  return challenge;
}

function createChallenge(mode: Challenge["mode"], phone: string) {
  cleanExpiredChallenges();
  if (challenges.size >= 5) throw new Error("Too many login attempts are in progress. Wait a few minutes and retry.");
  const challenge: Challenge = {
    id: randomUUID(),
    mode,
    phone,
    phase: "starting",
    message: mode === "qr" ? "Preparing a Telegram QR code…" : "Connecting to Telegram…",
    expiresAt: Date.now() + challengeLifetimeMs,
  };
  challenges.set(challenge.id, challenge);
  return challenge;
}

function startPhoneLogin(challenge: Challenge) {
  const client = createTelegramClient();

  void (async () => {
    let telegramAuthenticated = false;
    try {
      await (client as any).start({
        phoneNumber: async () => challenge.phone,
        phoneCode: async () => {
          challenge.phase = "code";
          challenge.message = "Enter the login code sent by Telegram.";
          return new Promise<string>((resolve) => { challenge.answer = resolve; });
        },
        password: async () => {
          challenge.phase = "password";
          challenge.message = "Enter your Telegram 2-step verification password.";
          return new Promise<string>((resolve) => { challenge.answer = resolve; });
        },
        onError: (error: unknown) => { throw error; },
      });
      telegramAuthenticated = true;
      await completeLogin(challenge, client);
    } catch (error) {
      if (telegramAuthenticated) {
        const detail = error instanceof Error ? `${error.name}: ${error.message}` : "Unknown error";
        console.error("[PixelVault] Telegram sign-in succeeded, but session setup failed:", detail);
      }
      challenge.phase = "error";
      challenge.message = safeErrorMessage(error, telegramAuthenticated);
    } finally {
      await (client as any).disconnect().catch(() => undefined);
    }
  })();
}

function startQrLogin(challenge: Challenge) {
  const client = createTelegramClient();
  void (async () => {
    let telegramAuthenticated = false;
    try {
      await client.connect();
      await (client as any).signInUserWithQrCode(telegramCredentials(), {
        qrCode: async ({ token }: { token: Buffer; expires: number }) => {
          challenge.qrUrl = `tg://login?token=${token.toString("base64url")}`;
          challenge.phase = "qr";
          challenge.message = "Scan this code with Telegram on your phone.";
        },
        password: async () => {
          challenge.phase = "password";
          challenge.message = "Enter your Telegram 2-step verification password.";
          return new Promise<string>((resolve) => { challenge.answer = resolve; });
        },
        onError: (error: unknown) => { throw error; },
        abortSignal: challenge.abortController?.signal,
      });
      telegramAuthenticated = true;
      await completeLogin(challenge, client);
    } catch (error) {
      if ((error as { name?: string })?.name === "AbortError") return;
      if (telegramAuthenticated) {
        const detail = error instanceof Error ? `${error.name}: ${error.message}` : "Unknown error";
        console.error("[PixelVault] Telegram sign-in succeeded, but session setup failed:", detail);
      }
      challenge.phase = "error";
      challenge.message = safeErrorMessage(error, telegramAuthenticated);
    } finally {
      await client.disconnect().catch(() => undefined);
    }
  })();
}

async function completeLogin(challenge: Challenge, client: any) {
  const me = await client.getMe();
  await connectToDatabase();
  const telegramUserId = String(me.id);
  const sessionString = client.session.save();
  const user = await User.findOneAndUpdate(
    { telegramUserId },
    {
      $set: {
        displayName: [me.firstName, me.lastName].filter(Boolean).join(" ") || "Telegram user",
        username: me.username || "",
        telegramSession: encryptSecret(sessionString),
      },
    },
    { new: true, upsert: true, setDefaultsOnInsert: true },
  );
  challenge.webToken = await createWebSession(String(user._id));
  challenge.phase = "complete";
  challenge.message = "Signed in successfully.";
}

export function submitLoginAnswer(id: string, value: string) {
  const challenge = getLoginChallenge(id);
  if (!challenge) throw new Error("This login attempt expired. Start again.");
  if (challenge.phase !== "code" && challenge.phase !== "password") throw new Error("Wait for Telegram to request the next login step.");
  if (!challenge.answer) throw new Error("The login step is not ready yet. Try again in a moment.");
  const answer = challenge.answer;
  challenge.answer = undefined;
  challenge.phase = "starting";
  challenge.message = "Checking with Telegram…";
  answer(value);
  return challenge;
}

export function publicChallenge(challenge: Challenge) {
  return { id: challenge.id, mode: challenge.mode, phase: challenge.phase, message: challenge.message, qrUrl: challenge.qrUrl };
}

export function getWebToken(challenge: Challenge) {
  return challenge.webToken;
}

export function cancelLoginChallenge(id: string) {
  const challenge = getLoginChallenge(id);
  if (!challenge) return;
  challenge.answer?.("");
  challenge.abortController?.abort();
  challenges.delete(id);
}
