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
4. Store the filenames, content type, dimensions, byte count, owner, and Telegram message IDs in MongoDB. Create an owner-scoped `AIMetadata` row in `pending` state.
5. Schedule per-image Mirage inference with Next.js `after()`. The task reconnects to Telegram, downloads the original, runs local inference, then saves the structured result, generated tags, searchable text, and AI description. Inference is serialized per Node.js process; failures mark that row as failed without removing the stored image.
6. If the image database write fails after Telegram upload, attempt to remove both Telegram messages.

## Gallery and search

The list endpoint returns paginated image and owner-scoped AI metadata. The UI requests each thumbnail from `/api/media/{imageId}?size=thumbnail`. The media route checks ownership, finds the Telegram message, downloads it server-side, and returns the bytes with private cache headers. Search includes AI scene, object, description, relation, event, and extracted-text fields alongside filename, tags, and manual description. Filters and sort order are applied by the list endpoint.

## Organization and Trash

Favourites, stars, and archive status are booleans on the owner-checked image record. Albums are owner-scoped MongoDB documents with image ObjectId references; removing or deleting an album never deletes its images. Moving an image to Trash sets `trashedAt`, preserving its media and album memberships for restoration. Permanent deletion first removes Telegram messages, then removes image and AI records and cleans up album references. Emptying Trash or deleting expired items is an explicit operation; there is no background deletion timer.

## Sharing

Authenticated users can create links for one image or an album. Share tokens are generated with cryptographic randomness; only their SHA-256 hashes are stored. Public metadata and media endpoints validate token status and optional expiry on every request. Revocation timestamps disable all further reads.

## Security boundaries

- Every image query includes the authenticated Telegram user ID.
- Album reads and writes check the album owner and image owner; public share media checks token, share owner, and album membership.
- Telegram credentials and encrypted session data are server-only.
- The browser gets an opaque web-session cookie, never a Telegram session string.
- The server checks upload MIME type against the decoded image format, enforces byte and pixel limits, and rejects undecodable images before storing.
- Mirage runs locally in the Node.js runtime. Its Cactus JavaScript, WASM, and model files live under `ai/cactus` outside the public static directory and are included only in the image API server bundle.
