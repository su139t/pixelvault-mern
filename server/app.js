import express from 'express';
import { URL } from 'node:url';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import authRoutes from './routes/auth.js';
import imageRoutes from './routes/images.js';
import albumRoutes from './routes/albums.js';
import { connectToDatabase } from './config/db.js';
import { errorHandler, notFound } from './middleware/errorHandler.js';
import { COOKIE_NAME, findAuthenticatedUser } from './services/sessions.js';
import AIMetadata from './models/AIMetadata.js';
import mongoose from 'mongoose';

const app = express();
function normalizeOrigin(value) {
  try { return new URL(value).origin; }
  catch { return value.trim().replace(/\/$/, ''); }
}

const allowedOrigins = new Set((process.env.CLIENT_URL || 'http://localhost:5173').split(',').map(normalizeOrigin).filter(Boolean));
if (process.env.NODE_ENV !== 'production') {
  allowedOrigins.add('http://localhost:5173');
  allowedOrigins.add('http://127.0.0.1:5173');
}

app.disable('x-powered-by');
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use((req, res, next) => {
  const origin = req.headers.origin;
  if (origin && !allowedOrigins.has(normalizeOrigin(origin))) {
    return res.status(403).json({ error: 'This website is not allowed to access PixelVault.' });
  }
  next();
});
app.use(cors({ origin: true, credentials: true }));
app.use(express.json({ limit: '1mb' }));
app.use(cookieParser());
app.use('/api/auth', rateLimit({ windowMs: 15 * 60 * 1000, limit: 60, standardHeaders: 'draft-8', legacyHeaders: false }));

// Keep the current private media URL shape while the React UI uses the new API.
app.use((req, _res, next) => {
  if (req.path.startsWith('/api/media/')) req.url = req.url.replace('/api/media/', '/api/images/').replace(/(\?.*)?$/, '/media$1');
  next();
});

app.get('/api/health', async (_req, res, next) => {
  try { await connectToDatabase(); res.json({ ok: true, database: 'connected' }); }
  catch (error) { next(error); }
});
app.get('/api/collections', async (req, res, next) => {
  try {
    const user = await findAuthenticatedUser(req.cookies?.[COOKIE_NAME]);
    if (!user) return res.status(401).json({ error: 'Please sign in to continue.' });
    const collections = await AIMetadata.aggregate([
      { $match: { owner: new mongoose.Types.ObjectId(user.id), status: 'completed' } },
      { $unwind: '$generatedTags' },
      { $group: { _id: { $toLower: '$generatedTags' }, name: { $first: '$generatedTags' }, count: { $sum: 1 } } },
      { $match: { count: { $gt: 1 } } }, { $sort: { count: -1, name: 1 } }, { $limit: 16 },
    ]);
    res.json({ collections: collections.map((item) => ({ name: item.name, count: item.count })) });
  } catch (error) { next(error); }
});
app.use('/api/auth', authRoutes);
app.use('/api/images', imageRoutes);
app.use('/api/albums', albumRoutes);
app.get('/api/users/me', async (req, res, next) => {
  try {
    const user = await findAuthenticatedUser(req.cookies?.[COOKIE_NAME]);
    res.json({ user: user ? { displayName: user.displayName, username: user.username } : null });
  } catch (error) { next(error); }
});

app.use(notFound);
app.use(errorHandler);

export default app;
