import supertest from 'supertest';
import { afterAll } from 'vitest';
import { createApp } from '../src/app.ts';
import { config } from '../src/config.ts';
import { createPool } from '../src/shared/db.ts';

/** Runs the real app against the real test database. */
export function useTestApp() {
  const pool = createPool(config.db);
  const server = createApp(pool).listen(0);

  afterAll(async () => {
    server.close();
    await pool.end();
  });

  return { api: supertest(server) };
}
