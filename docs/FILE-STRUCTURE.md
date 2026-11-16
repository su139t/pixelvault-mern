# File structure

```text
src/
  app/
    api/
      auth/                 Phone/QR login, login status, current user, logout
      albums/               Owner-scoped album CRUD and image membership
      collections/          Dynamic AI-tag collections
      images/               List, upload, edit, Trash and permanent deletion
      media/[id]/           Private thumbnail/original streaming
      shares/               Private share links and token-protected media
    globals.css             Shared page styles
    layout.tsx              Root HTML layout
    page.tsx                Dashboard and sign-in screen
  components/
    dashboard.tsx           Gallery, search, upload and metadata controls
    image-card.tsx          Photo card actions and AI metadata
    login-form.tsx          Telegram phone/QR/code/2FA form
    share-controls.tsx      Create and revoke image or album links
    shared-gallery.tsx      Read-only public share viewer
  lib/
    login-challenges.ts      In-process Telegram phone and QR login challenges
    auth.ts                 Cookie sessions and request ownership
    crypto.ts               Telegram session encryption at rest
    db.ts                   MongoDB connection
    errors.ts               Safe API error responses
    image-processing.ts     Image validation and thumbnail generation
    albums.ts               Album reference cleanup on permanent deletion
    mirage.ts               Private Cactus runtime and serialized Mirage inference
    telegram.ts             Teleproto client and Saved Messages operations
  models/
    AIMetadata.ts           Owner-scoped Mirage result and processing status
    album.ts                Owner-scoped album and photo references
    image.ts                Image metadata and organization flags
    share.ts                Hashed private share tokens and expiry
    login-session.ts        Web login session schema
    user.ts                 Telegram account and encrypted Telegram session
docs/
  ARCHITECTURE.md
  FILE-STRUCTURE.md
  LIBRARIES.md

ai/cactus/
  cactus.js                 Node.js Cactus WASM wrapper (not publicly served)
  cactus.wasm               Cactus WebAssembly runtime
  models/mirage.cact        Mirage vision model
```

The API route files are intentionally thin: they validate requests, call helpers in `src/lib`, and return JSON or media. Database structure lives in `src/models`.
