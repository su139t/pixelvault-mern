# PixelVault architecture

```text
React 19 + Vite client
        │ Axios requests and HTTP-only cookie
        ▼
Express API ─── Mongoose ─── MongoDB Atlas
        │
        ├── Teleproto ─── Telegram Saved Messages
        ├── Sharp ─────── image validation and thumbnails
        └── Cactus WASM ─ Mirage image metadata
```

## Code locations

- `client/src/components/` contains the PixelVault gallery, login, album and viewer UI.
- `client/src/services/api.js` centralizes Axios requests. Local requests use Vite's same-origin `/api` proxy so browser session cookies stay on the page's host.
- `server/routes/` contains authentication, image/media and album endpoints.
- `server/models/` defines the existing MongoDB collections and fields.
- `server/services/` contains Telegram, session encryption, image processing and Mirage logic.
- `ai/cactus/` holds the private Cactus JavaScript, WASM and Mirage model. It is not in the client public directory.

Telegram session strings are encrypted at rest. The browser receives a separate random web-session cookie marked HTTP-only. Protected API queries scope images to the signed-in Telegram account and albums/AI metadata to the owning MongoDB user.

## Data compatibility

The Mongoose model names and legacy fields are retained so existing collection names, document IDs, encrypted account sessions and Telegram message references continue to work. The only additive schema field is `AIMetadata.ocrText`; it is populated when Mirage returns text candidates. The legacy index cleanup drops only obsolete indexes and does not delete documents.
