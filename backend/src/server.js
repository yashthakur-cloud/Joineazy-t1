import { env } from './config/env.js';
import app from './app.js';
import { pool } from './db/pool.js';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

try {
  if (env.AUTO_INIT_DB === 'true') {
    const schema = await readFile(fileURLToPath(new URL('./db/schema.sql', import.meta.url)), 'utf8');
    await pool.query(schema);
    console.log('Database schema initialized.');
  }
  const server = app.listen(env.PORT, () => console.log(`Joineazy API listening on port ${env.PORT}.`));
  const shutdown = () => server.close(async () => {
    await pool.end();
    process.exit(0);
  });
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
} catch (error) {
  console.error('Server startup failed:', error);
  await pool.end();
  process.exit(1);
}
