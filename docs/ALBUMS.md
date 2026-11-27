# Albums

Albums group references to existing images. Album documents belong to a PixelVault user and store MongoDB image references; the image bytes remain in Telegram Saved Messages.

## Features

- Create, list, rename, and describe albums.
- Add or remove multiple images from an album.
- Choose an album cover from one of its images.
- Search within an album using filename, description, tags, or AI searchable text.
- Delete an album without deleting its images.

Album names are required and limited to 100 characters. Descriptions are limited to 500 characters. A membership request can contain up to 100 unique image IDs.

## Album routes

All routes require an authenticated session. Album IDs are validated before database lookup.

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/api/albums` | List the signed-in user's albums and summaries |
| `POST` | `/api/albums` | Create an album |
| `GET` | `/api/albums/:id` | Read an album and its visible images; accepts `q` |
| `PATCH` | `/api/albums/:id` | Update name, description, or cover |
| `POST` | `/api/albums/:id/images` | Add images to an album |
| `DELETE` | `/api/albums/:id/images` | Remove images from an album |
| `DELETE` | `/api/albums/:id` | Delete the album record |

Adding images checks that every image belongs to the current Telegram account and is not in Trash. Removing an image only removes album membership. Deleting the album also leaves images untouched.

Image and album ownership use different database keys: image records are scoped by `ownerTelegramId`; album documents are scoped by the authenticated PixelVault user's MongoDB ID.
