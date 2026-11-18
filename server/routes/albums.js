import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import Album from '../models/Album.js';
import Image from '../models/Image.js';
import AIMetadata from '../models/AIMetadata.js';
import { connectToDatabase } from '../config/db.js';
import mongoose from 'mongoose';

const router = Router();
const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
router.use(requireAuth);
router.param('id', (req, res, next, id) => {
  if (!mongoose.Types.ObjectId.isValid(id)) return res.status(404).json({ error: 'Album not found.' });
  next();
});

async function summarizeAlbums(user, albums) {
  const references = albums.flatMap((album) => album.imageIds || []);
  const images = references.length ? await Image.find({ _id: { $in: references }, ownerTelegramId: user.telegramUserId, trashedAt: null }).select('_id imageId').lean() : [];
  const byId = new Map(images.map((image) => [String(image._id), image]));
  return albums.map((album) => ({
    id: String(album._id), name: album.name, description: album.description,
    coverImageId: byId.get(String(album.coverImage))?.imageId || album.imageIds.map((id) => byId.get(String(id))?.imageId).find(Boolean) || null,
    imageCount: album.imageIds.filter((id) => byId.has(String(id))).length, updatedAt: album.updatedAt,
  }));
}

router.get('/', async (req, res, next) => {
  try {
    await connectToDatabase();
    const albums = await Album.find({ owner: req.user.id }).sort({ updatedAt: -1 }).lean();
    res.json({ albums: await summarizeAlbums(req.user, albums) });
  } catch (error) { next(error); }
});

router.post('/', async (req, res, next) => {
  try {
    const name = typeof req.body.name === 'string' ? req.body.name.trim().slice(0, 100) : '';
    const description = typeof req.body.description === 'string' ? req.body.description.trim().slice(0, 500) : '';
    if (!name) return res.status(400).json({ error: 'Enter an album name.' });
    const album = await Album.create({ owner: req.user.id, name, description });
    res.status(201).json({ album: { id: String(album._id), name, description, coverImageId: null, imageCount: 0, updatedAt: album.updatedAt } });
  } catch (error) { next(error); }
});

router.post('/:id/images', async (req, res, next) => {
  try {
    const ids = Array.isArray(req.body.imageIds) ? [...new Set(req.body.imageIds.filter((id) => typeof id === 'string' && id))].slice(0, 100) : [];
    if (!ids.length) return res.status(400).json({ error: 'Choose at least one image.' });
    const [album, images] = await Promise.all([
      Album.findOne({ _id: req.params.id, owner: req.user.id }),
      Image.find({ imageId: { $in: ids }, ownerTelegramId: req.user.telegramUserId, trashedAt: null }).select('_id'),
    ]);
    if (!album) return res.status(404).json({ error: 'Album not found.' });
    if (images.length !== ids.length) return res.status(404).json({ error: 'One or more images were not found.' });
    for (const image of images) album.imageIds.addToSet(image._id);
    if (!album.coverImage && images.length) album.coverImage = images[0]._id;
    await album.save(); res.json({ imageCount: album.imageIds.length });
  } catch (error) { next(error); }
});

router.delete('/:id/images', async (req, res, next) => {
  try {
    const ids = Array.isArray(req.body.imageIds) ? [...new Set(req.body.imageIds.filter((id) => typeof id === 'string' && id))].slice(0, 100) : [];
    if (!ids.length) return res.status(400).json({ error: 'Choose at least one image.' });
    const album = await Album.findOne({ _id: req.params.id, owner: req.user.id });
    if (!album) return res.status(404).json({ error: 'Album not found.' });
    const images = await Image.find({ imageId: { $in: ids }, ownerTelegramId: req.user.telegramUserId }).select('_id');
    const removeIds = new Set(images.map((image) => String(image._id)));
    album.imageIds = album.imageIds.filter((imageId) => !removeIds.has(String(imageId)));
    if (album.coverImage && removeIds.has(String(album.coverImage))) album.coverImage = album.imageIds[0] || null;
    await album.save(); res.json({ imageCount: album.imageIds.length });
  } catch (error) { next(error); }
});

router.get('/:id', async (req, res, next) => {
  try {
    const album = await Album.findOne({ _id: req.params.id, owner: req.user.id }).lean();
    if (!album) return res.status(404).json({ error: 'Album not found.' });
    const imageFilter = { _id: { $in: album.imageIds }, ownerTelegramId: req.user.telegramUserId, trashedAt: null };
    const query = String(req.query.q || '').trim().slice(0, 100);
    if (query) {
      const regex = new RegExp(escapeRegex(query), 'i');
      const matches = await AIMetadata.find({ owner: req.user.id, searchableText: regex }).select('image').lean();
      imageFilter.$or = [{ filename: regex }, { description: regex }, { tags: regex }, { _id: { $in: matches.map((record) => record.image) } }];
    }
    const images = await Image.find(imageFilter).sort({ createdAt: -1 }).lean();
    const metadata = images.length ? await AIMetadata.find({ owner: req.user.id, image: { $in: images.map((image) => image._id) } }).lean() : [];
    const byImage = new Map(metadata.map((item) => [String(item.image), item]));
    const visible = images.map((image) => {
      const ai = byImage.get(String(image._id));
      return { id: image.imageId, filename: image.filename, mimeType: image.mimeType, size: image.size, width: image.width, height: image.height, tags: image.tags, description: image.description, createdAt: image.createdAt, isFavorite: image.isFavorite, trashedAt: image.trashedAt, albumNames: [album.name], ...(ai ? { ai: { status: ai.status, modelId: ai.modelId, processedAt: ai.processedAt?.toISOString(), error: ai.error || undefined, generatedTags: ai.generatedTags || [], ocrText: ai.ocrText || '', result: ai.result || undefined } } : {}) };
    });
    res.json({ album: { id: String(album._id), name: album.name, description: album.description, coverImageId: album.coverImage ? String(album.coverImage) : null, imageCount: visible.length, updatedAt: album.updatedAt, images: visible } });
  } catch (error) { next(error); }
});

router.patch('/:id', async (req, res, next) => {
  try {
    const album = await Album.findOne({ _id: req.params.id, owner: req.user.id });
    if (!album) return res.status(404).json({ error: 'Album not found.' });
    if (typeof req.body.name === 'string') {
      const name = req.body.name.trim().slice(0, 100);
      if (!name) return res.status(400).json({ error: 'Album name cannot be empty.' });
      album.name = name;
    }
    if (typeof req.body.description === 'string') album.description = req.body.description.trim().slice(0, 500);
    if (req.body.coverImageId === null) album.coverImage = null;
    else if (typeof req.body.coverImageId === 'string') {
      const image = await Image.findOne({ imageId: req.body.coverImageId, ownerTelegramId: req.user.telegramUserId, _id: { $in: album.imageIds }, trashedAt: null }).select('_id');
      if (!image) return res.status(400).json({ error: 'Choose an image in this album as its cover.' });
      album.coverImage = image._id;
    }
    await album.save();
    const summary = (await summarizeAlbums(req.user, [album.toObject()]))[0];
    res.json({ album: { ...summary, description: album.description } });
  } catch (error) { next(error); }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const result = await Album.deleteOne({ _id: req.params.id, owner: req.user.id });
    if (!result.deletedCount) return res.status(404).json({ error: 'Album not found.' });
    res.json({ ok: true });
  } catch (error) { next(error); }
});

export default router;
