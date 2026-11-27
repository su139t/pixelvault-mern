# PixelVault architecture

```text
Browser
  React 19 + Vite
        │ same-origin /api in development; HTTP-only session cookie
        ▼
Express API (Node.js)
        ├── Mongoose ─────────────── MongoDB
        ├── Teleproto ───────────── Telegram Saved Messages
        ├── Sharp ───────────────── validation, thumbnails, inference input
        └── Cactus WASM + Mirage ── on-server image analysis
```

## Runtime boundaries

- `client/` is a browser-only React single-page application. It calls the API through `client/src/services/api.js`.
- `server/` is the Express API and owns database access, Telegram credentials, encryption keys, image processing, and inference.
- MongoDB stores account records, login sessions, image metadata, albums, and AI results. Original image bytes and generated thumbnails are Telegram Saved Messages documents; image records keep their Telegram message IDs.
- `ai/cactus/` contains the Cactus JavaScript runtime, WASM binary, and Mirage model. The server loads these files locally; they must not be copied to `client/public/`.

In local development, Vite proxies `/api` to the Express API so frontend and API requests remain same-origin for cookies. In production, the client can be hosted separately; configure the API URL, allowed client origin, and cross-site cookie settings accordingly.

## Request and data flow

1. The browser starts at `client/src/main.jsx` and renders the dashboard route.
2. The dashboard checks `/api/auth/me`. A signed-in user receives an HTTP-only `pixelvault_session` cookie; the browser JavaScript never reads the token.
3. Protected API routes resolve the cookie to a database user, then scope image operations to that user's Telegram account.
4. An image upload is validated and prepared by the server, sent to Telegram Saved Messages, and recorded in MongoDB with references to the original and thumbnail messages.
5. The client asks the server to analyze new images. Mirage runs on the server and its metadata is stored in MongoDB for display and search.

## Source map

| Location | Responsibility |
| --- | --- |
| `client/src/main.jsx` | React root, router, shared UI providers |
| `client/src/components/` | Login, dashboard, gallery, albums, image viewer, and UI controls |
| `client/src/services/api.js` | API URL selection, credentialed HTTP requests |
| `client/src/utils/image.js` | Client-side image-related helpers |
| `server/server.js` | Environment loading, API startup, initial database connection |
| `server/app.js` | Express middleware, API mounts, health route, error handling |
| `server/routes/` | Authentication, image/media, and album endpoints |
| `server/middleware/` | Authentication and API error handling |
| `server/models/` | MongoDB document schemas |
| `server/services/` | Telegram, encryption, image preparation, and Mirage runtime |
| `server/config/db.js` | Shared MongoDB connection |
| `ai/cactus/` | Private Cactus runtime assets and Mirage model |

## Data compatibility and ownership

The existing Mongoose model names and fields are retained so existing collection names, document IDs, encrypted account sessions, and Telegram message references remain usable. `AIMetadata.ocrText` is an additive field. Startup does not reset collections or delete stored media. The legacy index cleanup removes obsolete indexes only.

There are two ownership identifiers in use:

- Images are scoped by `ownerTelegramId`, which is also the Telegram account that owns the Saved Messages media.
- Albums and AI metadata are scoped by the PixelVault `User` MongoDB ID.

The API resolves both from the authenticated session and checks ownership before returning or changing records.

## Related guides

- [Authentication](./AUTHENTICATION.md)
- [Photo library and media](./PHOTO-LIBRARY.md)
- [Albums](./ALBUMS.md)
- [AI processing and search](./AI-PROCESSING.md)
- [Client application](./CLIENT.md)
- [Development and deployment](./DEVELOPMENT.md)

## Data compatibility

The Mongoose model names and legacy fields are retained so existing collection names, document IDs, encrypted account sessions and Telegram message references continue to work. The only additive schema field is `AIMetadata.ocrText`; it is populated when Mirage returns text candidates. The legacy index cleanup drops only obsolete indexes and does not delete documents.
