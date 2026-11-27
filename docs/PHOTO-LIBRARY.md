# Photo library and media

The image API is mounted at `/api/images`. All its routes require an authenticated session.

## Upload lifecycle

1. The dashboard posts one or more files as `multipart/form-data` to `POST /api/images`.
2. Multer keeps files in memory and limits the request to 10 files and `MAX_UPLOAD_BYTES` per file (20 MiB by default).
3. `prepareImage()` checks the supported MIME type against the actual image format, rejects empty/oversized files and images over 80 million pixels, and creates a WebP thumbnail no larger than 640 by 640 pixels.
4. The backend uploads the original and thumbnail as documents to the user's Telegram Saved Messages.
5. MongoDB stores an `Image` record with a generated `imageId`, dimensions, metadata, owner Telegram ID, and the two Telegram message IDs. It also creates a pending `AIMetadata` record.
6. If database persistence fails during upload, the route attempts to remove any uploaded Telegram messages and partial records.

Supported uploads are JPEG, PNG, WebP, GIF, and TIFF. The original bytes remain in Telegram; the database stores metadata and references rather than image blobs.

## Browsing and editing

`GET /api/images` returns pages of 50 images by default. Supported query parameters include:

- `view=photos|favorites|trash`
- `page` and `sort=newest|oldest|filename|largest`
- `q` for filename, image ID, user tags, description, or AI-generated searchable text
- `type=image/...`, `from`, and `to`
- `aiStatus=pending|processing|completed|failed`

`PATCH /api/images/:id` updates user tags, description, and/or favourite state. Tags are trimmed, deduplicated, limited to 20 entries, and clipped to 30 characters. Descriptions are limited to 1,000 characters.

## Media delivery

`GET /api/images/:id/media` streams the original from Telegram. Add `?size=thumbnail` to stream the WebP thumbnail, or `?inline=true` to display the original inline instead of as a download. Requests are checked against the authenticated user's Telegram account. Small thumbnails are cached in a bounded in-memory server cache.

## Favourites, Trash, and deletion

- Trash is a soft-delete: the image record receives `trashedAt`.
- Restore clears `trashedAt`.
- Permanent deletion removes the original and thumbnail Telegram messages, the MongoDB image and AI records, and any album references.
- `DELETE /api/images/trash?expired=true` permanently deletes items older than the configured `TRASH_RETENTION_DAYS` (30 days by default). `DELETE /api/images/trash` empties Trash.
- Bulk actions are available through `POST /api/images/bulk` and `DELETE /api/images/bulk`.

The retention setting controls the explicit "Delete expired" action; it does not itself schedule a background cleanup job.

## Main image routes

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/api/images` | Filter and page through the library |
| `POST` | `/api/images` | Upload up to 10 images |
| `GET` | `/api/images/:id` | Read one image and its AI metadata |
| `PATCH` | `/api/images/:id` | Edit tags, description, and favourite state |
| `GET` | `/api/images/:id/media` | Stream original or thumbnail |
| `POST` | `/api/images/:id/analyze` | Start or retry AI analysis |
| `POST` / `DELETE` | `/api/images/bulk` | Bulk organization or deletion |
| `DELETE` | `/api/images/trash` | Empty Trash or delete expired items |
| `POST` | `/api/images/:id/restore` | Restore an image from Trash |
| `DELETE` | `/api/images/:id` | Move an image to Trash |

Permanent single-item deletion uses `DELETE /api/images/:id?permanent=true` and is allowed only after the item is in Trash.
