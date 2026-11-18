# PixelVault development notes

- The application uses JavaScript ES modules. Keep browser code in `client/` and API/database code in `server/`.
- Keep Telegram credentials, session encryption keys, and MongoDB credentials on the server. Never commit `.env` files.
- Preserve existing MongoDB collections and Telegram message references. Do not reset the database or delete stored media as part of code changes.
- Keep Mirage WASM and model files under `ai/cactus/`; do not move them into the public client directory.
