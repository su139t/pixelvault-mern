# File structure

```text
src/
  app/
    api/
      auth/                 Phone/QR login, login status, current user, logout
      images/               List, upload, edit, delete
      media/[id]/           Private thumbnail/original streaming
    globals.css             Shared page styles
    layout.tsx              Root HTML layout
    page.tsx                Dashboard and sign-in screen
  components/
    dashboard.tsx           Gallery, search, upload and metadata controls
    login-form.tsx          Telegram phone/QR/code/2FA form
  lib/
    login-challenges.ts      In-process Telegram phone and QR login challenges
    auth.ts                 Cookie sessions and request ownership
    crypto.ts               Telegram session encryption at rest
    db.ts                   MongoDB connection
    errors.ts               Safe API error responses
    image-processing.ts     Image validation and thumbnail generation
    telegram.ts             Teleproto client and Saved Messages operations
  models/
    image.ts                Image metadata schema
    login-session.ts        Web login session schema
    user.ts                 Telegram account and encrypted Telegram session
docs/
  ARCHITECTURE.md
  FILE-STRUCTURE.md
  LIBRARIES.md
```

The API route files are intentionally thin: they validate requests, call helpers in `src/lib`, and return JSON or media. Database structure lives in `src/models`.
