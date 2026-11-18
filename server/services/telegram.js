import { TelegramClient } from 'teleproto';
import { StringSession } from 'teleproto/sessions';
import { uploads } from 'teleproto/client';

export function telegramCredentials() {
  const apiId = Number(process.env.TELEGRAM_API_ID);
  const apiHash = process.env.TELEGRAM_API_HASH?.trim();
  if (!apiId || !apiHash) throw new Error('Add TELEGRAM_API_ID and TELEGRAM_API_HASH to server/.env.');
  return { apiId, apiHash };
}

export function createTelegramClient(session = '') {
  const credentials = telegramCredentials();
  return new TelegramClient(new StringSession(session), credentials.apiId, credentials.apiHash, { connectionRetries: 3, autoReconnect: true });
}

export async function withTelegramClient(session, work) {
  const client = createTelegramClient(session);
  try { await client.connect(); return await work(client); }
  finally { await client.disconnect().catch(() => undefined); }
}

export async function uploadTelegramDocument(client, file, filename, caption) {
  const fileObject = new uploads.CustomFile(filename, file.byteLength, '', file);
  const message = await client.sendFile('me', { file: fileObject, caption, forceDocument: true });
  if (!message?.id) throw new Error('Telegram did not return a message ID for the uploaded image.');
  return message.id;
}

export async function downloadTelegramMessage(client, id) {
  const messages = await client.getMessages('me', { ids: [id] });
  const message = (Array.isArray(messages) ? messages[0] : messages);
  if (!message) throw new Error('The image is no longer available in Telegram Saved Messages.');
  const data = await client.downloadMedia(message);
  if (!Buffer.isBuffer(data)) throw new Error('Telegram returned an empty image.');
  return data;
}

export async function deleteTelegramMessages(client, ids) {
  if (ids.length) await client.deleteMessages('me', ids, { revoke: true });
}
