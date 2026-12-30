import express from 'express';
import type { Pool } from 'mysql2/promise';
import { errorHandler, unknownRoute } from './shared/http.ts';

export function createApp(pool: Pool) {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '10kb' }));

  app.get('/api/health', async (_req, res) => {
    await pool.query('SELECT 1');
    res.json({ status: 'ok' });
  });

  app.use(unknownRoute);
  app.use(errorHandler);
  return app;
}
