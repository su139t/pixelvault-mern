import { randomUUID } from 'node:crypto';
import { Router } from 'express';
import multer from 'multer';
import { requireAuth } from '../middleware/auth.js';
import AIMetadata from '../models/AIMetadata.js';
import Album from '../models/Album.js';
import Image from '../models/Image.js';
import { connectToDatabase } from '../config/db.js';
import { prepareImage } from '../services/image.js';
import { analyzeImage, getMirageModelId, getMirageSearchText, getMirageTags } from '../services/mirage.js';
import { deleteTelegramMessages, downloadTelegramMessage, uploadTelegramDocument, withTelegramClient } from '../services/telegram.js';
import { removeLegacyImageIndexes } from '../services/legacyIndexes.js';

const router = Router();
const maxUploadBytes = Number(process.env.MAX_UPLOAD_BYTES || 20 * 1024 * 1024);
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: maxUploadBytes, files: 10 } });
const cache = new Map();
const cacheBytes = { value: 0 };
const maxCacheBytes = 32 * 1024 * 1024;
const sorts = { newest: { createdAt: -1 }, oldest: { createdAt: 1 }, filename: { filename: 1 }, largest: { size: -1 } };
const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function rememberThumbnail(key, bytes) {
  if (bytes.length > 512 * 1024) return;
  const old = cache.get(key); if (old) cacheBytes.value -= old.length;
  cache.delete(key); cache.set(key, bytes); cacheBytes.value += bytes.length;
  while (cacheBytes.value > maxCacheBytes && cache.size) {
    const oldest = cache.keys().next().value; const data = cache.get(oldest);
    if (data) cacheBytes.value -= data.length;
    cache.delete(oldest);
  }
}

async function decorateImages(user, images) {
  if (!images.length) return [];
  const [albums, metadata] = await Promise.all([
    Album.find({ owner: user.id, imageIds: { $in: images.map((image) => image._id) } }).select('name imageIds').lean(),
    AIMetadata.find({ owner: user.id, image: { $in: images.map((image) => image._id) } }).lean(),
  ]);
  const albumNames = new Map();
  for (const album of albums) for (const ref of album.imageIds) {
    const id = String(ref);
    if (!images.some((image) => String(image._id) === id)) continue;
    albumNames.set(id, [...(albumNames.get(id) || []), album.name]);
  }
  const aiByImage = new Map(metadata.map((item) => [String(item.image), item]));
  return images.map((image) => {
    const ai = aiByImage.get(String(image._id));
    return {
      id: image.imageId, filename: image.filename, mimeType: image.mimeType, size: image.size,
      width: image.width, height: image.height, tags: image.tags, description: image.description,
      isFavorite: image.isFavorite ?? false, trashedAt: image.trashedAt, createdAt: image.createdAt,
      albumNames: albumNames.get(String(image._id)) || [],
      ...(ai ? { ai: { status: ai.status, modelId: ai.modelId, processedAt: ai.processedAt?.toISOString(), error: ai.error || undefined, generatedTags: ai.generatedTags || [], ocrText: ai.ocrText || '', result: ai.result || undefined } } : {}),
    };
  });
}

async function removeImagesFromAlbums(ownerId, imageIds) {
  if (!imageIds.length) return;
  const albums = await Album.find({ owner: ownerId, imageIds: { $in: imageIds } });
  const removed = new Set(imageIds.map(String));
  for (const album of albums) {
    album.imageIds = album.imageIds.filter((imageId) => !removed.has(String(imageId)));
    if (album.coverImage && removed.has(String(album.coverImage))) album.coverImage = album.imageIds[0] || null;
    await album.save();
  }
}

async function deleteRecordsAndMedia(user, images) {
  if (!images.length) return [];
  await withTelegramClient(user.telegramSession, async (client) => {
    const ids = images.flatMap((image) => [image.originalMessageId, image.thumbnailMessageId]);
    for (let offset = 0; offset < ids.length; offset += 100) await deleteTelegramMessages(client, ids.slice(offset, offset + 100));
  });
  const databaseIds = images.map((image) => image._id);
  await Image.deleteMany({ _id: { $in: databaseIds }, ownerTelegramId: user.telegramUserId });
  await Promise.all([AIMetadata.deleteMany({ image: { $in: databaseIds }, owner: user.id }), removeImagesFromAlbums(user.id, databaseIds)]);
  return images.map((image) => image.imageId);
}

router.use(requireAuth);

router.get('/', async (req, res, next) => {
  try {
    await connectToDatabase();
    await removeLegacyImageIndexes();
    const search = String(req.query.q || '').trim().slice(0, 100);
    const view = req.query.view || 'photos';
    const requestedPage = Number(req.query.page || 1);
    const page = Number.isFinite(requestedPage) ? Math.max(1, Math.floor(requestedPage)) : 1;
    const pageSize = 50;
    const filter = { ownerTelegramId: req.user.telegramUserId, trashedAt: view === 'trash' ? { $ne: null } : null };
    if (view === 'favorites') filter.isFavorite = true;
    if (search) {
      const regex = new RegExp(escapeRegex(search), 'i');
      const matches = await AIMetadata.find({ owner: req.user.id, searchableText: regex }).select('image').lean();
      filter.$or = [{ filename: regex }, { tags: regex }, { description: regex }, { imageId: regex }, { _id: { $in: matches.map((item) => item.image) } }];
    }
    if (typeof req.query.type === 'string' && req.query.type.startsWith('image/')) filter.mimeType = req.query.type;
    const dates = {};
    if (req.query.from && !Number.isNaN(Date.parse(req.query.from))) dates.$gte = new Date(req.query.from);
    if (req.query.to && !Number.isNaN(Date.parse(req.query.to))) dates.$lte = new Date(`${req.query.to}T23:59:59.999`);
    if (Object.keys(dates).length) filter.createdAt = dates;
    if (['pending', 'processing', 'completed', 'failed'].includes(req.query.aiStatus)) {
      const matches = await AIMetadata.find({ owner: req.user.id, status: req.query.aiStatus }).select('image').lean();
      filter._id = { $in: matches.map((item) => item.image) };
    }
    const total = await Image.countDocuments(filter);
    const images = await Image.find(filter).sort(sorts[req.query.sort] || sorts.newest).skip((page - 1) * pageSize).limit(pageSize).lean();
    res.json({ images: await decorateImages(req.user, images), page, pageSize, total, hasMore: page * pageSize < total });
  } catch (error) { next(error); }
});

router.post('/', upload.array('files', 10), async (req, res, next) => {
  try {
    const files = req.files || [];
    if (!files.length) return res.status(400).json({ error: 'Choose at least one image to upload.' });
    if (files.length > 10) return res.status(400).json({ error: 'Upload up to 10 images at a time.' });
    await connectToDatabase();
    await removeLegacyImageIndexes();
    const saved = [];
    await withTelegramClient(req.user.telegramSession, async (client) => {
      for (const file of files) {
        const prepared = await prepareImage(file);
        const imageId = randomUUID();
        let originalMessageId; let thumbnailMessageId; let databaseId;
        try {
          originalMessageId = await uploadTelegramDocument(client, prepared.original, prepared.filename, `PIXELVAULT_${imageId}`);
          thumbnailMessageId = await uploadTelegramDocument(client, prepared.thumbnail, `${imageId}.webp`, `PIXELVAULT_THUMB_${imageId}`);
          const image = await Image.create({ imageId, ownerTelegramId: req.user.telegramUserId, filename: prepared.filename, mimeType: prepared.mimeType, size: prepared.size, width: prepared.width, height: prepared.height, originalMessageId, thumbnailMessageId });
          databaseId = image._id;
          await AIMetadata.findOneAndUpdate({ image: databaseId, owner: req.user.id }, { $set: { status: 'pending', modelId: getMirageModelId(), processedAt: null, error: '' }, $setOnInsert: { result: null, generatedTags: [], searchableText: '' } }, { upsert: true, setDefaultsOnInsert: true });
          saved.push({ id: imageId, filename: prepared.filename });
        } catch (error) {
          if (databaseId) { await Image.deleteOne({ _id: databaseId, ownerTelegramId: req.user.telegramUserId }).catch(() => {}); await AIMetadata.deleteOne({ image: databaseId, owner: req.user.id }).catch(() => {}); }
          await deleteTelegramMessages(client, [originalMessageId, thumbnailMessageId].filter(Number.isFinite)).catch(() => {});
          throw error;
        }
      }
    });
    res.status(201).json({ uploaded: saved });
  } catch (error) {
    if (/Choose a JPEG|Each image must be smaller|This image could not be read|content does not match|dimensions are too large/.test(error.message)) error.status = 400;
    next(error);
  }
});

async function processAiJobs(user, jobs) {
  if (!jobs.length) return;
  try {
    await withTelegramClient(user.telegramSession, async (client) => {
      for (const job of jobs) {
        const filter = { image: job.databaseId, owner: user.id };
        try {
          await AIMetadata.updateOne(filter, { $set: { status: 'processing', modelId: getMirageModelId(), processedAt: null, error: '' } });
          const original = await downloadTelegramMessage(client, job.messageId);
          const result = await analyzeImage(original);
          const description = typeof result.reasoning === 'string' ? result.reasoning.trim().replace(/\s+/g, ' ').slice(0, 1000) : '';
          const ocrText = Array.isArray(result.text) ? result.text.map((item) => typeof item === 'string' ? item : (typeof item?.text === 'string' ? item.text : (typeof item?.string === 'string' ? item.string : ''))).filter(Boolean).join('\n').slice(0, 10000) : '';
          await Promise.all([
            AIMetadata.updateOne(filter, { $set: { status: 'completed', modelId: getMirageModelId(), result, generatedTags: getMirageTags(result), searchableText: getMirageSearchText(result), ocrText, processedAt: new Date(), error: '' } }),
            ...(description ? [Image.updateOne({ _id: job.databaseId, ownerTelegramId: user.telegramUserId }, { $set: { description } })] : []),
          ]);
        } catch (error) {
          console.error('Mirage processing failed for uploaded image', { imageId: job.imageId, error });
          await AIMetadata.updateOne(filter, { $set: { status: 'failed', modelId: getMirageModelId(), processedAt: new Date(), error: 'Mirage processing failed. See server logs.' } }).catch(() => {});
        }
      }
    });
  } catch (error) {
    console.error('Could not start image AI processing', error);
    await AIMetadata.updateMany({ image: { $in: jobs.map((job) => job.databaseId) }, owner: user.id, status: 'processing' }, { $set: { status: 'failed', processedAt: new Date(), error: 'Mirage processing failed. See server logs.' } }).catch(() => {});
  }
}

router.post('/:id/analyze', async (req, res, next) => {
  try {
    await connectToDatabase();
    const image = await Image.findOne({ imageId: req.params.id, ownerTelegramId: req.user.telegramUserId }).select('_id originalMessageId').lean();
    if (!image) return res.status(404).json({ error: 'Image not found.' });

    const metadataFilter = { image: image._id, owner: req.user.id };
    const metadata = await AIMetadata.findOneAndUpdate(
      { ...metadataFilter, status: { $in: ['pending', 'failed'] } },
      { $set: { status: 'processing', modelId: getMirageModelId(), processedAt: null, error: '' } },
      { new: true },
    );
    if (!metadata) {
      const current = await AIMetadata.findOne(metadataFilter).select('status').lean();
      if (!current) return res.status(404).json({ error: 'AI metadata not found for this image.' });
      return res.status(current.status === 'completed' ? 200 : 202).json({ status: current.status });
    }

    await processAiJobs(req.user, [{ imageId: image.imageId, databaseId: image._id, messageId: image.originalMessageId }]);
    const finished = await AIMetadata.findOne(metadataFilter).select('status').lean();
    res.json({ status: finished?.status || 'failed' });
  } catch (error) { next(error); }
});

router.post('/bulk', async (req, res, next) => {
  try {
    const ids = Array.isArray(req.body?.ids) ? [...new Set(req.body.ids.filter((id) => typeof id === 'string' && id))].slice(0, 100) : [];
    if (!ids.length) return res.status(400).json({ error: 'Select at least one image.' });
    await connectToDatabase();
    if (['trash', 'restore'].includes(req.body.action)) {
      const result = await Image.updateMany({ imageId: { $in: ids }, ownerTelegramId: req.user.telegramUserId }, { $set: { trashedAt: req.body.action === 'trash' ? new Date() : null } });
      return res.json({ updatedCount: result.modifiedCount });
    }
    if (req.body.action === 'permanent-delete') {
      const images = await Image.find({ imageId: { $in: ids }, ownerTelegramId: req.user.telegramUserId, trashedAt: { $ne: null } }).lean();
      const deletedIds = await deleteRecordsAndMedia(req.user, images); return res.json({ deletedIds, deletedCount: deletedIds.length });
    }
    if (req.body.field !== 'isFavorite' || typeof req.body.value !== 'boolean') return res.status(400).json({ error: 'Choose images and a valid organization action.' });
    const result = await Image.updateMany({ imageId: { $in: ids }, ownerTelegramId: req.user.telegramUserId }, { $set: { isFavorite: req.body.value } });
    res.json({ updatedCount: result.modifiedCount });
  } catch (error) { next(error); }
});

router.delete('/bulk', async (req, res, next) => {
  try {
    const ids = Array.isArray(req.body?.ids) ? [...new Set(req.body.ids.filter((id) => typeof id === 'string' && id))].slice(0, 100) : [];
    if (!ids.length) return res.status(400).json({ error: 'Select at least one image to delete.' });
    await connectToDatabase();
    const permanent = req.query.permanent === 'true';
    const images = await Image.find({ imageId: { $in: ids }, ownerTelegramId: req.user.telegramUserId, ...(permanent ? { trashedAt: { $ne: null } } : {}) }).lean();
    if (!permanent) {
      const trashedAt = new Date(); await Image.updateMany({ _id: { $in: images.map((image) => image._id) }, ownerTelegramId: req.user.telegramUserId }, { $set: { trashedAt } });
      return res.json({ deletedIds: images.map((image) => image.imageId), deletedCount: images.length, trashed: true });
    }
    const deletedIds = await deleteRecordsAndMedia(req.user, images);
    res.json({ deletedIds, deletedCount: deletedIds.length });
  } catch (error) { next(error); }
});

router.delete('/trash', async (req, res, next) => {
  try {
    await connectToDatabase();
    const configured = Number(process.env.TRASH_RETENTION_DAYS ?? 30);
    const retentionDays = Number.isFinite(configured) && configured > 0 ? configured : 30;
    const filter = { ownerTelegramId: req.user.telegramUserId, trashedAt: { $ne: null } };
    if (req.query.expired === 'true') filter.trashedAt = { $lte: new Date(Date.now() - retentionDays * 86400000) };
    const images = await Image.find(filter).lean();
    const ids = await deleteRecordsAndMedia(req.user, images);
    res.json({ deletedCount: ids.length, retentionDays });
  } catch (error) { next(error); }
});

router.get('/:id/media', async (req, res) => {
  try {
    await connectToDatabase();
    const image = await Image.findOne({ imageId: req.params.id, ownerTelegramId: req.user.telegramUserId }).lean();
    if (!image) return res.status(404).json({ error: 'Image not found.' });
    const thumbnail = req.query.size === 'thumbnail';
    const inline = req.query.inline === 'true';
    const messageId = thumbnail ? image.thumbnailMessageId : image.originalMessageId;
    const key = `${req.user.telegramUserId}:${image.imageId}:${messageId}`;
    let bytes = thumbnail ? cache.get(key) : null;
    if (!bytes) {
      bytes = await withTelegramClient(req.user.telegramSession, (client) => downloadTelegramMessage(client, messageId));
      if (thumbnail) rememberThumbnail(key, bytes);
    } else { cache.delete(key); cache.set(key, bytes); }
    res.set({ 'Content-Type': thumbnail ? 'image/webp' : image.mimeType, 'Content-Length': String(bytes.length), 'Cache-Control': 'private, max-age=300', 'X-Content-Type-Options': 'nosniff', 'Content-Disposition': thumbnail || inline ? 'inline' : `attachment; filename*=UTF-8''${encodeURIComponent(image.filename)}` });
    res.send(bytes);
  } catch (error) { console.error('Could not read media from Telegram', error); res.status(502).json({ error: 'Could not load this image from Telegram.' }); }
});

router.patch('/:id', async (req, res, next) => {
  try {
    const update = {};
    if (Array.isArray(req.body.tags)) update.tags = [...new Set(req.body.tags.map((tag) => String(tag).trim().slice(0, 30)).filter(Boolean))].slice(0, 20);
    if (typeof req.body.description === 'string') update.description = req.body.description.trim().slice(0, 1000);
    if (typeof req.body.isFavorite === 'boolean') update.isFavorite = req.body.isFavorite;
    if (!Object.keys(update).length) return res.status(400).json({ error: 'No supported changes were provided.' });
    const image = await Image.findOneAndUpdate({ imageId: req.params.id, ownerTelegramId: req.user.telegramUserId }, { $set: update }, { returnDocument: 'after' }).lean();
    if (!image) return res.status(404).json({ error: 'Image not found.' });
    res.json({ image: { id: image.imageId, tags: image.tags, description: image.description, isFavorite: image.isFavorite } });
  } catch (error) { next(error); }
});

router.post('/:id/restore', async (req, res, next) => {
  try {
    const image = await Image.findOneAndUpdate({ imageId: req.params.id, ownerTelegramId: req.user.telegramUserId }, { $set: { trashedAt: null } });
    if (!image) return res.status(404).json({ error: 'Image not found.' });
    res.json({ ok: true });
  } catch (error) { next(error); }
});

router.post('/:id', async (req, res, next) => {
  try {
    const image = await Image.findOneAndUpdate({ imageId: req.params.id, ownerTelegramId: req.user.telegramUserId }, { $set: { trashedAt: null } });
    if (!image) return res.status(404).json({ error: 'Image not found.' });
    res.json({ ok: true });
  } catch (error) { next(error); }
});

router.delete('/:id', async (req, res, next) => {
  try {
    await connectToDatabase();
    const image = await Image.findOne({ imageId: req.params.id, ownerTelegramId: req.user.telegramUserId }).lean();
    if (!image) return res.status(404).json({ error: 'Image not found.' });
    if (req.query.permanent !== 'true') {
      const trashedAt = new Date(); await Image.updateOne({ _id: image._id }, { $set: { trashedAt } });
      return res.json({ ok: true, trashedAt });
    }
    if (!image.trashedAt) return res.status(409).json({ error: 'Move this photo to Trash before permanently deleting it.' });
    await deleteRecordsAndMedia(req.user, [image]);
    res.json({ ok: true });
  } catch (error) { next(error); }
});

router.get('/:id', async (req, res, next) => {
  try {
    const image = await Image.findOne({ imageId: req.params.id, ownerTelegramId: req.user.telegramUserId }).lean();
    if (!image) return res.status(404).json({ error: 'Image not found.' });
    res.json({ image: (await decorateImages(req.user, [image]))[0] });
  } catch (error) { next(error); }
});

export default router;
