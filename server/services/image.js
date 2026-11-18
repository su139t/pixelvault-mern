import sharp from 'sharp';

const allowedTypes = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/tiff']);
const formatTypes = { jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif', tiff: 'image/tiff' };
const maxBytes = Number(process.env.MAX_UPLOAD_BYTES || 20 * 1024 * 1024);
const maxImagePixels = 80_000_000;

export function prepareImage(file) {
  const mimeType = file.mimetype;
  if (!allowedTypes.has(mimeType)) throw new Error('Choose a JPEG, PNG, WebP, GIF, or TIFF image.');
  if (!file.size || file.size > maxBytes) throw new Error(`Each image must be smaller than ${Math.round(maxBytes / 1024 / 1024)} MiB.`);
  const original = file.buffer;
  return sharp(original, { animated: false, failOn: 'error' }).metadata().then(async (info) => {
    if (!info.width || !info.height || !info.format) throw new Error('This image could not be read.');
    if (formatTypes[info.format] !== mimeType) throw new Error('The image content does not match its file type.');
    if (info.width * info.height > maxImagePixels) throw new Error('Image dimensions are too large to process.');
    const thumbnail = await sharp(original, { animated: false, failOn: 'error' }).rotate().resize({ width: 640, height: 640, fit: 'inside', withoutEnlargement: true }).webp({ quality: 76 }).toBuffer();
    return { original, thumbnail, width: info.width, height: info.height, mimeType, filename: file.originalname.replace(/[\\/\0]/g, '_').slice(0, 240) || 'image', size: file.size };
  });
}
