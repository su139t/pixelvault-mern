import { COOKIE_NAME, findAuthenticatedUser } from '../services/sessions.js';

export async function requireAuth(req, res, next) {
  try {
    const user = await findAuthenticatedUser(req.cookies?.[COOKIE_NAME]);
    if (!user) return res.status(401).json({ error: 'Please sign in to continue.' });
    req.user = user;
    next();
  } catch (error) { next(error); }
}
