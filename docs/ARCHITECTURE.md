# Architecture and data flow

## Sign-in

1. The browser starts phone or QR login through `/api/auth/login`.
2. For phone login, Teleproto waits for the Telegram code. For QR login, Teleproto issues short-lived login tokens that PixelVault renders locally as QR images; the browser polls for refreshed codes and login status.
3. When requested, either flow asks for the Telegram 2-step verification password.
4. On success, PixelVault stores the Telegram session encrypted in MongoDB. It creates a separate random web-session cookie marked `HttpOnly`, `SameSite=Strict`, and `Secure` in production.
5. Each protected request resolves that cookie to a PixelVault user and Telegram account.

The temporary login flow currently lives in process memory. Do not run multiple app instances until that state is moved to shared storage.

## Upload

1. Check the signed-in user, MIME type, and configured file-size limit.
2. Sharp reads the image and creates a bounded WebP thumbnail.
3. Upload the original and thumbnail as separate documents in the user's Saved Messages. Each caption includes a unique PixelVault ID.
4. Store the filenames, content type, dimensions, byte count, tags, descriptions, owner, and Telegram message IDs in MongoDB.
5. If the database write fails after Telegram upload, attempt to remove both Telegram messages.

## Gallery and search

The list endpoint returns metadata only. The UI requests each thumbnail from `/api/media/{imageId}?size=thumbnail`. The media route checks ownership, finds the Telegram message, downloads it server-side, and returns the bytes with private cache headers. Search uses MongoDB text matching over filename, tags and manual description.

## Delete

The server verifies ownership, deletes both Telegram messages, then removes the MongoDB record. A network failure can leave one Telegram message behind; the record remains if deletion fails so a user can retry.

## Security boundaries

- Every image query includes the authenticated Telegram user ID.
- Telegram credentials and encrypted session data are server-only.
- The browser gets an opaque web-session cookie, never a Telegram session string.
- The server checks upload type, size and image decodability before storing.
- AI image analysis is intentionally disabled pending review of Telegram API terms.
