export function notFound(req, res) {
  res.status(404).json({ error: 'Route not found.' });
}

export function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error);
  if (error.name === 'ZodError') {
    return res.status(400).json({ error: 'Invalid request.', details: error.issues });
  }
  const pgStatus = { '23505': 409, '22P02': 400, '23503': 400 }[error.code];
  if (pgStatus) return res.status(pgStatus).json({ error: error.code === '23505' ? 'A record with these details already exists.' : 'Invalid or related record.' });
  console.error(error);
  res.status(error.status || 500).json({ error: error.status ? error.message : 'An unexpected server error occurred.' });
}
