# Libraries

| Library | What PixelVault uses it for |
| --- | --- |
| Next.js | Web pages, React rendering and server-side API routes |
| React | Interactive dashboard and login form |
| TypeScript | Types for API data, database models and UI code |
| Tailwind CSS | Not included in this starter; simple CSS keeps the initial UI dependency-light |
| Mongoose | MongoDB connection, schemas and database queries |
| Teleproto | Server-side Telegram MTProto login, Saved Messages uploads and private media downloads |
| Sharp | Read image dimensions and produce small WebP thumbnails |
| Node.js `crypto` | AES-GCM encryption for Telegram session strings and hashes for web cookies |

## Why Teleproto runs only on the server

Telegram API credentials and the user's Telegram session are powerful credentials. Server routes use them to access Saved Messages. The browser receives only PixelVault metadata and image bytes returned by owner-checked routes.

## Why the thumbnail is a second Telegram message

MongoDB stores text and message references, not image binaries. The app uploads a small thumbnail to Saved Messages too, allowing the gallery to request the smaller image without downloading each original.
