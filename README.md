# PixelVault

PixelVault is a small image library that stores full-size images and gallery thumbnails in the signed-in user's Telegram Saved Messages. MongoDB keeps searchable metadata and Telegram message references. The app is written with Next.js, TypeScript, Mongoose, Teleproto and Sharp.

## First version scope

- Sign in to an existing Telegram account with a phone code or Telegram QR code, including optional Telegram 2-step verification.
- Upload one or more supported images.
- Save an original and a lightweight thumbnail in Telegram Saved Messages.
- Browse images, search filenames/tags/descriptions, edit tags and a manual description, and delete images.
- Proxy private media through authenticated server routes; the browser never receives Telegram credentials.

Account creation, albums, favorites, semantic search and AI image analysis are not part of this version. Telegram's current API terms raise a question about sending Telegram-hosted images to AI models; resolve that before adding AI analysis.

## Requirements

- Node.js 20 or later
- MongoDB (local or hosted)
- A Telegram account and Telegram API credentials from [my.telegram.org](https://my.telegram.org/apps)

## Run locally

1. Copy `.env.example` to `.env.local` and fill in the values.
2. Make sure `SESSION_ENCRYPTION_KEY` is a base64-encoded 32-byte key. Do not change it after users have signed in unless you first re-encrypt stored sessions.
3. Install dependencies with `npm install`.
4. Start the development server with `npm run dev` and open `http://localhost:3000`.

Choose phone login to receive a Telegram code, or QR login to scan a short-lived code from Telegram's mobile app. If 2-step verification is enabled, PixelVault asks for that password after either method. New Telegram account registration is intentionally omitted.

## Configuration

| Variable | Purpose |
| --- | --- |
| `MONGODB_URI` | MongoDB database connection string |
| `TELEGRAM_API_ID` | Telegram application ID |
| `TELEGRAM_API_HASH` | Telegram application hash; server-only secret |
| `SESSION_ENCRYPTION_KEY` | 32-byte base64 key for encrypting Telegram sessions at rest |
| `MAX_UPLOAD_BYTES` | Optional image upload limit; defaults to 20 MiB |

Never commit `.env.local`. Never expose Telegram credentials or session strings to client-side code. If a session string is exposed, revoke the session from an official Telegram app.

## How the app is organized

See [docs/FILE-STRUCTURE.md](docs/FILE-STRUCTURE.md) for the directory map, [docs/LIBRARIES.md](docs/LIBRARIES.md) for library roles, and [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for request and storage flows.

## Important deployment note

Teleproto uses Node.js networking and persistent Telegram sessions. Deploy this app to a Node.js host that supports the required outbound connections and persistent server-side session storage. A static export or Edge-only runtime is not suitable. The initial login challenge is kept in process memory while the user enters a code, so run one app instance or replace that temporary challenge store with shared storage before scaling horizontally.

## Data and failure behavior

- Original and thumbnail binaries are held by Telegram; MongoDB stores metadata, owner identity and Telegram message IDs.
- Image IDs and captions use random UUIDs. The MongoDB record is always checked against the signed-in Telegram user before a private operation.
- Telegram and MongoDB do not share a transaction. Upload code attempts to remove Telegram messages if saving metadata fails. If Telegram deletion partially fails, an orphaned message may need manual cleanup.
- Browser image requests pass through the app's authenticated media endpoint. This protects private images, but the app server still relays those bytes and uses bandwidth.
- AI descriptions are not generated in this version. Telegram's API terms must be reviewed before processing Telegram-hosted images with an AI model.

## Current limitations

- Login challenges are process-local and expire after ten minutes.
- This is an educational starter, not a production multi-tenant service. Add rate limiting, monitoring, backup/restore, and a shared challenge store before public deployment.
- Album and favorite fields can be added later without changing where image bytes are stored.
