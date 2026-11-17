import { TelegramClient } from "teleproto";
import { StringSession } from "teleproto/sessions";
import { uploads } from "teleproto/client";

export function telegramCredentials() {
  // Read bindings at call time. Cloudflare secrets are runtime bindings and
  // must not be captured while the Worker bundle is being initialized.
  const apiId = Number(process.env.TELEGRAM_API_ID);
  const apiHash = process.env.TELEGRAM_API_HASH?.trim();
  if (!apiId || !apiHash) throw new Error("Add TELEGRAM_API_ID and TELEGRAM_API_HASH to .env.local.");
  return { apiId, apiHash };
}

export function createTelegramClient(session = "") {
  const credentials = telegramCredentials();
  return new TelegramClient(new StringSession(session), credentials.apiId, credentials.apiHash, {
    connectionRetries: 3,
    autoReconnect: true,
  });
}

export async function withTelegramClient<T>(session: string, work: (client: TelegramClient) => Promise<T>) {
  const client = createTelegramClient(session);
  try {
    await client.connect();
    return await work(client);
  } finally {
    await client.disconnect();
  }
}

export async function uploadTelegramDocument(client: TelegramClient, file: Buffer, filename: string, caption: string) {
  const fileObject = new uploads.CustomFile(filename, file.byteLength, "", file);
  const message = await client.sendFile("me", { file: fileObject, caption, forceDocument: true });
  if (!message?.id) throw new Error("Telegram did not return a message ID for the uploaded image.");
  return message.id;
}

export async function findTelegramMessage(client: TelegramClient, id: number) {
  const messages = await client.getMessages("me", { ids: [id] });
  return (Array.isArray(messages) ? messages[0] : messages) as object | null;
}

export async function downloadTelegramMessage(client: TelegramClient, id: number) {
  const message = await findTelegramMessage(client, id);
  if (!message) throw new Error("The image is no longer available in Telegram Saved Messages.");
  const data = await client.downloadMedia(message as never);
  if (!Buffer.isBuffer(data)) throw new Error("Telegram returned an empty image.");
  return data;
}

export async function deleteTelegramMessages(client: TelegramClient, ids: number[]) {
  if (!ids.length) return;
  await client.deleteMessages("me", ids, { revoke: true });
}
