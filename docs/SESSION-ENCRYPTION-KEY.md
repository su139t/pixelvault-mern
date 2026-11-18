# Login session encryption key error

## Problem

Telegram accepts the sign-in, but PixelVault cannot finish creating its session. The server terminal reports:

```text
SESSION_ENCRYPTION_KEY must decode to exactly 32 bytes.
```

PixelVault encrypts Telegram session data before storing it. The `SESSION_ENCRYPTION_KEY` value in the environment file is missing, malformed, or does not decode to 32 bytes.

## Solution

1. Generate a new 32-byte key encoded as Base64:

   ```bash
   openssl rand -base64 32
   ```

2. Set the generated value in `server/.env` or the root `.env` used for local development:

   ```dotenv
   SESSION_ENCRYPTION_KEY=paste-the-generated-value-here
   ```

   Keep the key private and do not commit the `.env` file.

3. Stop the development server with **Ctrl+C**, then start it again:

   ```bash
   npm run dev
   ```

4. Try signing in again.

## Important

Keep this key unchanged after PixelVault has stored encrypted Telegram sessions. Changing it later prevents PixelVault from decrypting those sessions. For an existing installation, back up the key and re-encrypt stored sessions before rotating it. If the failed login was the first sign-in and no sessions have been saved, replacing the malformed key is safe.
