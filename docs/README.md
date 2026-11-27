# PixelVault documentation

This folder explains the repository by its main responsibilities and user-facing functions.

## Start here

- [Architecture](./ARCHITECTURE.md) - component boundaries, data flow, storage, and ownership.
- [Development and deployment](./DEVELOPMENT.md) - environment variables, local setup, scripts, and hosting.

## Function guides

- [Client application](./CLIENT.md) - React entry point, dashboard, UI components, and API client.
- [Authentication](./AUTHENTICATION.md) - Telegram phone and QR sign-in, session cookies, and secret storage.
- [Photo library and media](./PHOTO-LIBRARY.md) - upload, browsing, edits, media delivery, favourites, and Trash.
- [Albums](./ALBUMS.md) - album lifecycle, membership, covers, and API.
- [AI processing and search](./AI-PROCESSING.md) - Mirage inference, metadata lifecycle, model files, and AI-assisted search.
- [Session encryption key troubleshooting](./SESSION-ENCRYPTION-KEY.md) - fix key configuration errors without losing access to stored sessions.

## Repository map

```text
client/       React + Vite browser application
server/       Express API, MongoDB models, and backend services
ai/cactus/    Private Cactus runtime, WASM binary, and Mirage model
docs/         Architecture and function-specific guides
```

For project setup, begin with [Development and deployment](./DEVELOPMENT.md). For a specific feature, use its function guide above.
