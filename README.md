# PixelVault

PixelVault is a JavaScript MERN application.

## Documentation

See [`docs/README.md`](./docs/README.md) for the project guide and function-specific documentation.

## Current application layout

- `client/` is the React 19 + Vite application. It carries over the existing PixelVault branding, dashboard, login screen, gallery, album controls, image viewer, filters, favourites, and Trash UI.
- `server/` is the Express API. It uses Mongoose, Teleproto, Sharp, encrypted Telegram sessions, and the existing Mirage inference runtime.
- `ai/cactus/` contains the original Cactus WASM and Mirage model. It stays outside the public client directory.
The server keeps the existing Mongoose model names and fields so MongoDB collection names, document IDs, Telegram message references, and encrypted account sessions can continue to be used. No database reset or collection migration is run at startup.

## Local development

1. Copy `server/.env.example` to `server/.env` (or keep using the existing root `.env`). Fill in MongoDB, Telegram, and session encryption settings.
2. Install all workspace dependencies from the repository root:

   ```sh
   npm install
   ```

3. Start the Express API and Vite client:

   ```sh
   npm run dev
   ```

The client runs at `http://localhost:5173` and the API at `http://localhost:5000`. `npm run build` builds the client and validates the server; `npm run lint` runs ESLint on both.

For separate processes, use `npm run dev:server` and `npm run dev:client`.

## Environment

Backend configuration belongs in `server/.env` and is never exposed through Vite:

- `MONGODB_URI`
- `TELEGRAM_API_ID`
- `TELEGRAM_API_HASH`
- `SESSION_ENCRYPTION_KEY` (base64-encoded 32-byte key)
- `CLIENT_URL` (comma-separated allowed frontend origins)
- `PORT`, `NODE_ENV`, `MAX_UPLOAD_BYTES`, and `TRASH_RETENTION_DAYS`

The browser only needs `VITE_API_URL`. Keep it as `/api` during local development so Vite proxies requests through the same host as the page (important for session cookies). In production, set it to the deployed backend URL such as `https://api.example.com/api`. Keep Telegram and encryption secrets out of `client/.env`.

## API overview

- `/api/auth`: Telegram phone/QR sign-in, verification, current user, logout
- `/api/images`: image upload/list/edit, media, bulk operations, trash, restore, and deletion
- `/api/albums`: album management and image membership
- `/api/health`: API and MongoDB health check

The API uses HTTP-only session cookies, CORS origin checks, Helmet, request limits, upload validation, and per-user ownership filters.

## Deployment

Deploy `client/` as a static Vite site (for example, Cloudflare Pages) and run the backend as a persistent Node.js service (for example, Render, Railway, or Fly.io). For the backend, deploy from the repository root so `ai/cactus/` is present beside `server/`, then use `npm install` and `npm start`. Set `VITE_API_URL` to the deployed API's `/api` URL. Set `CLIENT_URL` to the exact frontend origin on the backend. Production cookies use HTTPS and `SameSite=None` to work across separate frontend and API hosts. Configure MongoDB Atlas network access and all Telegram/session secrets on the backend host.

Keep the backend on a Node.js host: Teleproto, Sharp, and the local Mirage WASM runtime need Node-compatible server execution.
