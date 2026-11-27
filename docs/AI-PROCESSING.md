# AI processing and search

PixelVault runs image analysis on the backend with the Mirage model through the Cactus WebAssembly runtime. The browser does not download the model.

## Processing flow

1. A successful image upload creates an `AIMetadata` record with status `pending`.
2. The client queues an authenticated request to `POST /api/images/:id/analyze`. The dashboard serializes its own requests so newly uploaded images are submitted one at a time.
3. The API reads the original image from Telegram Saved Messages.
4. Sharp auto-rotates the image, resizes it within 768 by 768 pixels, removes alpha, converts to sRGB RGB pixels, and passes those pixels to Mirage.
5. Mirage returns structured image information. The API stores the raw result, generated tags, normalized searchable text, extracted OCR text, status, model ID, processing time, and any error. A concise generated description is also copied to the image record when present.

`AIMetadata.status` is one of `pending`, `processing`, `completed`, or `failed`. The dashboard displays AI status and polls while jobs are pending or processing. A later request to the analysis endpoint can retry a failed job. If inference fails, the server records the failure and logs diagnostic context; image upload itself remains complete.

The runtime serializes inference calls within a server process because the loaded WASM module and its memory are shared. Its model initialization is lazy and reused after the first successful load.

## Search and generated metadata

The API derives tags from the detected scene setting and object names. It also builds normalized searchable text from the structured result, excluding non-text fields such as IDs, bounding boxes, scores, masks, and segmentation data.

Library and album search match filenames, user tags, descriptions, and AI searchable text. OCR candidates are stored in `ocrText` and remain part of the structured model result/searchable values when returned by Mirage.

## Runtime files and deployment

Keep all runtime assets in `ai/cactus/`:

- `cactus.js` - Cactus JavaScript/WASM loader
- `cactus.wasm` - runtime binary
- `models/mirage.cact` - Mirage model

The backend resolves these paths relative to `server/services/mirage.js`. Deploy the backend with the repository's `ai/cactus/` directory present. Do not move these files into `client/public/` or expose them as static browser assets.
