import { NextResponse } from "next/server";

export function errorResponse(error: unknown, status = 400) {
  const message = error instanceof Error ? error.message : "Something went wrong.";
  return NextResponse.json({ error: message }, { status });
}

export function safeErrorMessage(error: unknown, telegramAuthenticated = false) {
  if (!(error instanceof Error)) return "Telegram login failed. Please try again.";
  const message = `${error.name} ${error.message}`.toUpperCase();
  if (/TELEGRAM_API_ID|TELEGRAM_API_HASH/.test(message)) {
    return "Telegram authentication is not configured on the server. Add TELEGRAM_API_ID and TELEGRAM_API_HASH to the Worker secrets.";
  }
  if (/MONGODB_URI/.test(message)) {
    return "Database authentication is not configured on the server. Add MONGODB_URI to the Worker secrets.";
  }
  if (/SESSION_ENCRYPTION_KEY/.test(message)) {
    return "Session encryption is not configured correctly on the server.";
  }
  if (/API_ID_INVALID|API_ID_PUBLISHED_FLOOD/.test(message)) {
    return "Telegram rejected the API credentials configured on the server. Check TELEGRAM_API_ID and TELEGRAM_API_HASH.";
  }
  if (/ETIMEDOUT|ECONNRESET|ENETUNREACH|EHOSTUNREACH|ENOTFOUND|CONNECTION/.test(message)) {
    return "The server could not connect to Telegram. Check Worker networking and try again.";
  }
  if (/\bPHONE_CODE_INVALID\b|\bPHONE_CODE_EXPIRED\b|\bPHONE_CODE_EMPTY\b|\bPASSWORD_HASH_INVALID\b/.test(message)) {
    return "Telegram rejected that login code or password. Check it and try again.";
  }
  if (/\bPHONE_NUMBER_INVALID\b/.test(message)) {
    return "Telegram rejected that phone number. Check the country code and try again.";
  }
  if (telegramAuthenticated) {
    return "Telegram accepted the sign-in, but PixelVault could not finish creating your session. Check the server terminal for the setup error.";
  }
  return "Telegram login failed. Please try again or wait before retrying.";
}
