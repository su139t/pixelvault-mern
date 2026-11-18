export function notFound(_req, res) {
  res.status(404).json({ error: 'API endpoint not found.' });
}

export function errorHandler(error, _req, res, _next) {
  if (res.headersSent) return;
  const status = error.status || (error.name === 'MulterError' ? 400 : 500);
  if (status >= 500) console.error('API request failed', error);
  res.status(status).json({ error: status >= 500 ? 'Something went wrong. Please try again.' : error.message });
}
