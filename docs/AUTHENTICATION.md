# Authentication

PixelVault uses Telegram as its identity provider. Telegram credentials and Telegram session strings remain on the server.

## Sign-in flows

### Phone number

1. The client sends a phone number to `POST /api/auth/login`.
2. The server asks Telegram to send a login code and creates a short-lived phone challenge.
3. The client submits the code to `POST /api/auth/verify`.
4. If Telegram requires two-step verification, the same endpoint accepts the password for the challenge's current phase.
5. On success, the server saves or updates the PixelVault user, encrypts the Telegram session, creates a web session, and sets the session cookie.

Phone challenges expire after 10 minutes. Their Telegram session material is encrypted before it is stored.

### QR code

1. The client sends `{ "mode": "qr" }` to `POST /api/auth/login`.
2. The server creates a Telegram QR challenge and returns the Telegram deep link for display as a QR image.
3. The client polls `GET /api/auth/verify?id=...` until the QR is scanned and Telegram completes sign-in.
4. If Telegram requests a two-step password, the client submits it to `POST /api/auth/verify`.

QR challenges and their active Telegram clients are held in the server process memory and are temporary. Keep the API process available while a QR sign-in is in progress. The server expires old challenges and limits concurrent QR challenges.

## Web sessions

- The browser receives a random `pixelvault_session` cookie with `HttpOnly`, `Path=/`, and a seven-day lifetime. It is `Secure` in production and uses `SameSite=None` in production or `SameSite=Lax` in development.
- MongoDB stores only a SHA-256 hash of the web-session token. Expired session records use a TTL index.
- `GET /api/auth/me` returns public profile information for the current session.
- `POST /api/auth/logout` deletes the server-side session and clears the cookie.
- Protected routes use `requireAuth` to resolve the cookie and attach the authenticated user to the request.

The cookie is the browser's only session credential; frontend code should not read, save, or log it.

## Telegram session encryption

The reusable Telegram session string is encrypted at rest with AES-256-GCM using `SESSION_ENCRYPTION_KEY`. That environment variable must be Base64 encoding of exactly 32 bytes. Keep it on the backend, back it up securely, and do not rotate it without re-encrypting stored Telegram sessions.

See [Session encryption key troubleshooting](./SESSION-ENCRYPTION-KEY.md) for setup and recovery guidance.

## Authentication endpoints

| Method | Path | Purpose |
| --- | --- | --- |
| `POST` | `/api/auth/login` | Start phone sign-in or QR sign-in |
| `POST` | `/api/auth/verify` | Submit a phone code or Telegram 2-step password |
| `GET` | `/api/auth/verify?id=...` | Poll a phone or QR challenge |
| `DELETE` | `/api/auth/verify?id=...` | Cancel a challenge |
| `GET` | `/api/auth/me` | Read the current public user profile |
| `POST` | `/api/auth/logout` | Revoke the current web session |

The routes also retain `/api/auth/telegram/...` aliases for compatibility.
