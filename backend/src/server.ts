import { createApp } from './app.ts';
import { config } from './config.ts';
import { createPool, whenDatabaseIsUp } from './shared/db.ts';

const pool = createPool(config.db);
await whenDatabaseIsUp(() => pool.query('SELECT 1'));

const server = createApp(pool).listen(config.port, (error) => {
  if (error) throw error;
  console.log(`Duck Store API listening on http://localhost:${config.port}`);
});

function shutdown() {
  // Let in-flight requests finish before closing their database connections.
  server.close(() => void pool.end());
}
process.once('SIGINT', shutdown);
process.once('SIGTERM', shutdown);
