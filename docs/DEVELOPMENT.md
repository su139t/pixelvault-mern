# Development and deployment

## Prerequisites

- Node.js and npm
- MongoDB, local or hosted
- Telegram API ID and API hash for Telegram sign-in
- A persistent backend host with access to the repository's `ai/cactus/` runtime files

## Local setup

1. Install workspace dependencies from the repository root:

   ```sh
   npm install
   ```

2. Configure backend variables in `server/.env` or the root `.env`. Use [server/.env.example](../server/.env.example) as the template. The server loads both locations.
3. Set `MONGODB_URI`, `TELEGRAM_API_ID`, `TELEGRAM_API_HASH`, and a valid `SESSION_ENCRYPTION_KEY`. The key must be Base64 encoding of 32 bytes; see [the key guide](./SESSION-ENCRYPTION-KEY.md).
4. Start both processes:

   ```sh
   npm run dev
   ```

The Vite client is served at `http://localhost:5173` and the API listens on port `5000` by default. Vite proxies `/api` to the API. To run processes separately, use `npm run dev:client` and `npm run dev:server`.

The browser-side `VITE_API_URL` is documented in [client/.env.example](../client/.env.example). Development always uses `/api` and the Vite proxy; in production this value can point to the deployed API URL.

## Scripts

| Command | Effect |
| --- | --- |
| `npm run dev` | Start client and API together |
| `npm run dev:client` | Start Vite only |
| `npm run dev:server` | Start the API only |
| `npm run lint` | Run ESLint for client and server |
| `npm run build` | Build the Vite client, then run the server build check |
| `npm start` | Start the production API |

There is no root test script currently. The server's `build` script runs its lint check.

## Environment variables

### Server

| Variable | Purpose |
| --- | --- |
| `PORT` | API port; defaults to `5000` |
| `NODE_ENV` | Enables production cookie and server behavior |
| `MONGODB_URI` | MongoDB connection string |
| `TELEGRAM_API_ID`, `TELEGRAM_API_HASH` | Telegram client credentials |
| `SESSION_ENCRYPTION_KEY` | Base64-encoded 32-byte key for Telegram sessions |
| `CLIENT_URL` | Comma-separated allowed frontend origins |
| `MAX_UPLOAD_BYTES` | Per-image upload limit; defaults to 20 MiB |
| `TRASH_RETENTION_DAYS` | Age threshold for the explicit expired-Trash action; defaults to 30 days |

### Client

| Variable | Purpose |
| --- | --- |
| `VITE_API_URL` | API base URL for production builds; defaults to `/api` |
| `VITE_DEV_API_URL` | Optional Vite proxy target override; defaults to `http://127.0.0.1:5000` |

Keep MongoDB, Telegram, and encryption secrets out of client environment files and frontend bundles.

## Deployment notes

- Host `client/` as a static Vite site and run `server/` as a persistent Node.js service.
- Deploy from the repository root so the backend can access `ai/cactus/`.
- Set the production `VITE_API_URL` to the API URL, including `/api`.
- Set server `CLIENT_URL` to the exact frontend origin. Production cross-origin sessions require HTTPS and the server's secure, `SameSite=None` cookie behavior.
- Configure MongoDB network access and all secrets on the backend host.
- Keep existing MongoDB collections and Telegram Saved Messages intact. Startup does not reset application data.
