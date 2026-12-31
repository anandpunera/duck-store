import express from 'express';
import type { Pool } from 'mysql2/promise';
import { withConnection } from './shared/db.ts';
import { errorHandler, unknownRoute } from './shared/http.ts';
import { orderRoutes } from './store/orderRoutes.ts';
import { OrderService } from './store/orderService.ts';
import { DuckRepository } from './warehouse/duckRepository.ts';
import { duckRoutes } from './warehouse/duckRoutes.ts';
import { DuckService } from './warehouse/duckService.ts';

export function createApp(pool: Pool) {
  const ducks = new DuckRepository(pool);

  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '10kb' }));

  app.get('/api/health', async (_req, res) => {
    await withConnection(pool, (connection) => connection.query('SELECT 1'));
    res.json({ status: 'ok' });
  });
  app.use('/api/ducks', duckRoutes(new DuckService(ducks)));
  app.use('/api/orders', orderRoutes(new OrderService(ducks)));

  app.use(unknownRoute);
  app.use(errorHandler);
  return app;
}
